import "server-only";
import { createSign } from "node:crypto";
import { z } from "zod";
import { github, GitHubError, repoPath } from "../github/client";
import type { RepositoryRef } from "../repository";

export type GitHubAppConfig = {
  appId: string;
  slug: string;
  clientId: string;
  clientSecret: string;
  privateKey: string | null;
  webhookSecret: string | null;
  configured: boolean;
  appReady: boolean;
  missingFields: string[];
};

export function readGitHubAppConfig(): GitHubAppConfig {
  const appId = process.env.GITHUB_APP_ID?.trim() || "";
  const slug = process.env.GITHUB_APP_SLUG?.trim() || "devlens";
  const clientId = process.env.GITHUB_APP_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GITHUB_APP_CLIENT_SECRET?.trim() || "";
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY?.trim() || "";
  const privateKey = privateKeyRaw ? privateKeyRaw.replace(/\\n/g, "\n") : null;
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET?.trim() || null;

  const missingFields: string[] = [];
  if (!clientId) missingFields.push("GITHUB_APP_CLIENT_ID");
  if (!clientSecret) missingFields.push("GITHUB_APP_CLIENT_SECRET");
  if (!appId) missingFields.push("GITHUB_APP_ID");
  if (!privateKey) missingFields.push("GITHUB_APP_PRIVATE_KEY");
  if (!webhookSecret) missingFields.push("GITHUB_WEBHOOK_SECRET");

  return {
    appId,
    slug,
    clientId,
    clientSecret,
    privateKey,
    webhookSecret,
    configured: Boolean(clientId && clientSecret),
    appReady: Boolean(appId && clientId && clientSecret && privateKey),
    missingFields,
  };
}

/** Signs a short-lived GitHub App JWT (RS256) using Node crypto without external JWT packages. */
export function createGitHubAppJwt(appId: string, privateKeyPem: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }),
  ).toString("base64url");
  const unsigned = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = signer.sign(privateKeyPem).toString("base64url");
  return `${unsigned}.${signature}`;
}

const userSchema = z.object({
  id: z.number(),
  login: z.string(),
  avatar_url: z.string(),
});

const userReposSchema = z.array(
  z.object({
    id: z.number(),
    full_name: z.string(),
    private: z.boolean(),
    default_branch: z.string(),
    description: z.string().nullable(),
    html_url: z.string(),
    permissions: z
      .object({
        admin: z.boolean().optional(),
        maintain: z.boolean().optional(),
        push: z.boolean().optional(),
        pull: z.boolean().optional(),
      })
      .optional(),
  }),
);

const installationsSchema = z.object({
  installations: z.array(
    z.object({
      id: z.number(),
      account: z.object({ login: z.string(), type: z.string() }),
      repository_selection: z.string(),
    }),
  ),
});

export async function fetchAuthenticatedUser(token: string) {
  return github("/user", userSchema, { token, noStore: true });
}

export async function fetchUserRepositories(token: string) {
  return github(
    "/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator,organization_member",
    userReposSchema,
    {
      token,
      noStore: true,
    },
  );
}

export async function fetchUserInstallations(token: string) {
  try {
    return await github("/user/installations?per_page=30", installationsSchema, {
      token,
      noStore: true,
    });
  } catch {
    return { installations: [] };
  }
}

/** Verifies server-side that the authenticated user can read the requested repository. */
export async function verifyUserRepositoryAccess(
  ref: RepositoryRef,
  token: string,
): Promise<{ private: boolean; canPush: boolean; canAdmin: boolean }> {
  const repoAccessSchema = z.object({
    id: z.number(),
    full_name: z.string(),
    private: z.boolean(),
    permissions: z
      .object({
        admin: z.boolean().optional(),
        maintain: z.boolean().optional(),
        push: z.boolean().optional(),
        pull: z.boolean().optional(),
      })
      .optional(),
  });
  const repo = await github(repoPath(ref.owner, ref.repo), repoAccessSchema, {
    token,
    noStore: true,
  });
  if (repo.private && repo.permissions && repo.permissions.pull === false) {
    throw new GitHubError(
      "Your authenticated GitHub account does not have read permission on this private repository.",
      403,
      "FORBIDDEN_REPOSITORY",
    );
  }
  return {
    private: repo.private,
    canPush: Boolean(
      repo.permissions?.push || repo.permissions?.maintain || repo.permissions?.admin,
    ),
    canAdmin: Boolean(repo.permissions?.admin || repo.permissions?.maintain),
  };
}

/** Requests a short-lived installation token when full GitHub App credentials are configured. */
export async function getInstallationToken(installationId: number): Promise<string | null> {
  const cfg = readGitHubAppConfig();
  if (!cfg.appReady || !cfg.privateKey) return null;
  const jwt = createGitHubAppJwt(cfg.appId, cfg.privateKey);
  const res = await fetch(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${jwt}`,
        "X-GitHub-Api-Version": "2026-03-10",
        "User-Agent": "DevLens-Repository-Intelligence",
      },
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) return null;
  const parsed = z.object({ token: z.string() }).safeParse(await res.json());
  return parsed.success ? parsed.data.token : null;
}

/** Revokes an OAuth user token via GitHub's application token endpoint when configured. */
export async function revokeGitHubToken(accessToken: string): Promise<void> {
  const cfg = readGitHubAppConfig();
  if (!cfg.configured) return;
  try {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    await fetch(`https://api.github.com/applications/${encodeURIComponent(cfg.clientId)}/token`, {
      method: "DELETE",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json",
        "User-Agent": "DevLens-Repository-Intelligence",
      },
      body: JSON.stringify({ access_token: accessToken }),
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    // Cookie clearance still completes locally even if upstream revocation times out.
  }
}
