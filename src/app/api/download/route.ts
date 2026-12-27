import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, guardRequest } from "@/lib/api";
import { repositorySchema } from "@/lib/repository";
import { github, GitHubError, repoPath } from "@/lib/github/client";
import { repoSchema } from "@/lib/github/schemas";
import { getSession } from "@/lib/auth/session";
import { verifyUserRepositoryAccess } from "@/lib/auth/github-app";

export const runtime = "nodejs";
export const maxDuration = 45;

const branchSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9._/-]+$/, "Invalid branch name.")
  .refine((val) => !val.includes(".."), "Invalid branch name.");

/** Streams a bounded ZIP archive of a public or authorized private repository without exposing tokens. */
export async function GET(request: Request) {
  try {
    guardRequest(request);
    const params = new URL(request.url).searchParams;
    const ref = repositorySchema.parse(params.get("repo"));
    const session = await getSession();
    const token = session?.accessToken;

    let allowPrivate = false;
    if (session) {
      const access = await verifyUserRepositoryAccess(ref, session.accessToken);
      allowPrivate = access.private;
    }

    const repo = await github(repoPath(ref.owner, ref.repo), repoSchema, { token });
    if (repo.private && !allowPrivate) {
      throw new GitHubError(
        "Sign in with GitHub to download archives for private repositories you own or can access.",
        403,
        "PRIVATE_REPOSITORY",
      );
    }

    const branch = params.get("branch")
      ? branchSchema.parse(params.get("branch"))
      : repo.default_branch;
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2026-03-10",
      "User-Agent": "DevLens-Repository-Intelligence",
    };
    const authToken = token ?? process.env.GITHUB_TOKEN;
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const upstream = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}/zipball/${encodeURIComponent(branch)}`,
      { headers, signal: AbortSignal.timeout(30_000) },
    );
    if (!upstream.ok || !upstream.body) {
      throw new GitHubError(
        "Could not download repository archive from GitHub.",
        502,
        "ARCHIVE_UNAVAILABLE",
      );
    }

    const filename = `${ref.owner}-${ref.repo}-${branch.replace(/[^a-zA-Z0-9._-]/g, "_")}.zip`;
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
