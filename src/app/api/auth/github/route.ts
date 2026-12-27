import { NextResponse } from "next/server";
import { apiError, guardRequest } from "@/lib/api";
import { generatePkceChallenge, generateRandomToken } from "@/lib/auth/crypto";
import { readGitHubAppConfig } from "@/lib/auth/github-app";
import { buildOAuthTxCookie } from "@/lib/auth/session";

export const runtime = "nodejs";

function safeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/auth";
  return raw;
}

export async function GET(request: Request) {
  try {
    guardRequest(request);
    const cfg = readGitHubAppConfig();
    if (!cfg.configured) {
      return NextResponse.json(
        {
          error: "GitHub App OAuth is not configured on this server.",
          code: "GITHUB_APP_UNCONFIGURED",
          missingFields: cfg.missingFields,
          guidance:
            "Create a GitHub App and set GITHUB_APP_CLIENT_ID and GITHUB_APP_CLIENT_SECRET in .env.local. See docs/GITHUB_APP_SETUP.md.",
        },
        { status: 503 },
      );
    }

    const url = new URL(request.url);
    const state = generateRandomToken(24);
    const codeVerifier = generateRandomToken(48);
    const codeChallenge = generatePkceChallenge(codeVerifier);
    const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim() || url.origin;
    const redirectUri = `${origin}/api/auth/callback`;

    const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
    authorizeUrl.searchParams.set("client_id", cfg.clientId);
    authorizeUrl.searchParams.set("redirect_uri", redirectUri);
    authorizeUrl.searchParams.set("state", state);
    authorizeUrl.searchParams.set("code_challenge", codeChallenge);
    authorizeUrl.searchParams.set("code_challenge_method", "S256");

    const txCookie = buildOAuthTxCookie({
      state,
      codeVerifier,
      returnTo,
      expiresAt: Date.now() + 600_000,
    });

    const response = NextResponse.redirect(authorizeUrl.toString());
    response.cookies.set(txCookie.name, txCookie.value, txCookie.options);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
