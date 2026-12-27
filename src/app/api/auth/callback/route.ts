import { NextResponse } from "next/server";
import { z } from "zod";
import { constantTimeEqual } from "@/lib/auth/crypto";
import { fetchAuthenticatedUser, readGitHubAppConfig } from "@/lib/auth/github-app";
import {
  buildSessionCookie,
  clearCookieOptions,
  OAUTH_TX_COOKIE,
  readOAuthTxCookie,
} from "@/lib/auth/session";

export const runtime = "nodejs";

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string().default("bearer"),
  scope: z.string().default(""),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim() || url.origin;
  const failRedirect = (reason: string) => {
    const target = new URL("/auth", origin);
    target.searchParams.set("error", reason);
    const res = NextResponse.redirect(target);
    res.cookies.set(OAUTH_TX_COOKIE, "", clearCookieOptions());
    return res;
  };

  const cfg = readGitHubAppConfig();
  if (!cfg.configured) return failRedirect("unconfigured");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const tx = await readOAuthTxCookie();

  if (!code || !state || !tx || !constantTimeEqual(state, tx.state)) {
    return failRedirect("invalid_state");
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "DevLens-Repository-Intelligence",
      },
      body: JSON.stringify({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        code_verifier: tx.codeVerifier,
        redirect_uri: `${origin}/api/auth/callback`,
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!tokenRes.ok) return failRedirect("token_exchange_failed");

    const tokenParsed = tokenResponseSchema.safeParse(await tokenRes.json());
    if (!tokenParsed.success) return failRedirect("token_exchange_failed");

    const user = await fetchAuthenticatedUser(tokenParsed.data.access_token);
    const sessionCookie = buildSessionCookie({
      userId: user.id,
      login: user.login,
      avatarUrl: user.avatar_url,
      accessToken: tokenParsed.data.access_token,
      tokenType: tokenParsed.data.token_type,
      scope: tokenParsed.data.scope,
    });

    const destination = new URL(
      tx.returnTo.startsWith("/") && !tx.returnTo.startsWith("//") ? tx.returnTo : "/auth",
      origin,
    );
    const res = NextResponse.redirect(destination);
    res.cookies.set(sessionCookie.name, sessionCookie.value, sessionCookie.options);
    res.cookies.set(OAUTH_TX_COOKIE, "", clearCookieOptions());
    return res;
  } catch {
    return failRedirect("callback_error");
  }
}
