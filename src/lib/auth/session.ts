import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { constantTimeEqual, decryptPayload, encryptPayload, generateRandomToken } from "./crypto";
import { GitHubError } from "../github/client";

export const SESSION_COOKIE = "devlens_session";
export const OAUTH_TX_COOKIE = "devlens_oauth_tx";

const sessionSchema = z.object({
  userId: z.number(),
  login: z.string(),
  avatarUrl: z.string(),
  accessToken: z.string().min(1),
  tokenType: z.string(),
  scope: z.string(),
  csrfToken: z.string().min(16),
  createdAt: z.number(),
  expiresAt: z.number(),
});

const oauthTxSchema = z.object({
  state: z.string().min(16),
  codeVerifier: z.string().min(32),
  returnTo: z.string(),
  expiresAt: z.number(),
});

export type UserSession = z.infer<typeof sessionSchema>;
export type OAuthTransaction = z.infer<typeof oauthTxSchema>;

export type PublicSessionView =
  | {
      authenticated: true;
      user: { id: number; login: string; avatarUrl: string };
      csrfToken: string;
    }
  | { authenticated: false };

function cookieBaseOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function getSession(): Promise<UserSession | null> {
  try {
    const store = await cookies();
    const raw = store.get(SESSION_COOKIE)?.value;
    if (!raw) return null;
    const decrypted = decryptPayload<unknown>(raw);
    const parsed = sessionSchema.safeParse(decrypted);
    if (!parsed.success || parsed.data.expiresAt <= Date.now()) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<UserSession> {
  const session = await getSession();
  if (!session) {
    throw new GitHubError(
      "Connect your GitHub account to access private repositories or Guardian settings.",
      401,
      "AUTH_REQUIRED",
    );
  }
  return session;
}

export function toPublicSession(session: UserSession | null): PublicSessionView {
  if (!session) return { authenticated: false };
  return {
    authenticated: true,
    user: {
      id: session.userId,
      login: session.login,
      avatarUrl: session.avatarUrl,
    },
    csrfToken: session.csrfToken,
  };
}

export function verifyCsrf(request: Request, session: UserSession) {
  const headerToken = request.headers.get("x-csrf-token") ?? "";
  if (!headerToken || !constantTimeEqual(headerToken, session.csrfToken)) {
    throw new GitHubError("Invalid or missing CSRF token.", 403, "CSRF_FAILED");
  }
}

export function buildSessionCookie(
  input: Omit<UserSession, "csrfToken" | "createdAt" | "expiresAt">,
) {
  const now = Date.now();
  const payload: UserSession = {
    ...input,
    csrfToken: generateRandomToken(24),
    createdAt: now,
    expiresAt: now + 7 * 86_400_000,
  };
  return {
    name: SESSION_COOKIE,
    value: encryptPayload(payload),
    options: cookieBaseOptions(7 * 86_400),
  };
}

export function buildOAuthTxCookie(tx: OAuthTransaction) {
  return {
    name: OAUTH_TX_COOKIE,
    value: encryptPayload(tx),
    options: cookieBaseOptions(600),
  };
}

export async function readOAuthTxCookie(): Promise<OAuthTransaction | null> {
  try {
    const store = await cookies();
    const raw = store.get(OAUTH_TX_COOKIE)?.value;
    if (!raw) return null;
    const parsed = oauthTxSchema.safeParse(decryptPayload<unknown>(raw));
    if (!parsed.success || parsed.data.expiresAt <= Date.now()) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function clearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
