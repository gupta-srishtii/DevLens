import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { revokeGitHubToken } from "@/lib/auth/github-app";
import {
  clearCookieOptions,
  getSession,
  OAUTH_TX_COOKIE,
  SESSION_COOKIE,
  verifyCsrf,
} from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (session) {
      verifyCsrf(request, session);
      await revokeGitHubToken(session.accessToken);
    }

    const res = NextResponse.json({ disconnected: true });
    res.cookies.set(SESSION_COOKIE, "", clearCookieOptions());
    res.cookies.set(OAUTH_TX_COOKIE, "", clearCookieOptions());
    return res;
  } catch (error) {
    return apiError(error);
  }
}
