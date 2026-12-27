import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, guardRequest } from "@/lib/api";
import { repositorySchema } from "@/lib/repository";
import { requireSession, verifyCsrf } from "@/lib/auth/session";
import { verifyUserRepositoryAccess } from "@/lib/auth/github-app";
import { github, repoPath } from "@/lib/github/client";
import { repoSchema } from "@/lib/github/schemas";
import { processGuardianEvent } from "@/lib/guardian/github";

export const runtime = "nodejs";
export const maxDuration = 45;

const scanBodySchema = z.object({
  repository: z.string().min(3).max(300),
  branch: z.string().min(1).max(120).optional(),
});

const commitListSchema = z.array(
  z.object({
    sha: z.string(),
    files: z.array(z.object({ filename: z.string(), status: z.string() })).optional(),
  }),
);

const singleCommitSchema = z.object({
  sha: z.string(),
  files: z.array(z.object({ filename: z.string(), status: z.string() })).default([]),
});

export async function POST(request: Request) {
  try {
    guardRequest(request);
    const session = await requireSession();
    verifyCsrf(request, session);
    const body = scanBodySchema.parse(await request.json());
    const ref = repositorySchema.parse(body.repository);
    await verifyUserRepositoryAccess(ref, session.accessToken);

    const repo = await github(repoPath(ref.owner, ref.repo), repoSchema, {
      token: session.accessToken,
      noStore: true,
    });
    const branch = body.branch || repo.default_branch;
    const commits = await github(
      `${repoPath(ref.owner, ref.repo)}/commits?sha=${encodeURIComponent(branch)}&per_page=1`,
      commitListSchema,
      { token: session.accessToken, noStore: true },
    );
    const headSha = commits[0]?.sha;
    if (!headSha) {
      return NextResponse.json({ error: "No commits found on this branch." }, { status: 404 });
    }

    const detail = await github(
      `${repoPath(ref.owner, ref.repo)}/commits/${headSha}`,
      singleCommitSchema,
      { token: session.accessToken, noStore: true },
    );

    const event = await processGuardianEvent({
      repoFullName: repo.full_name,
      eventType: "manual",
      deliveryId: `manual-${headSha.slice(0, 12)}-${Date.now()}`,
      branch,
      commitSha: headSha,
      changedPaths: detail.files.map((f) => ({ path: f.filename, status: f.status })),
      userToken: session.accessToken,
    });

    return NextResponse.json({ event });
  } catch (error) {
    return apiError(error);
  }
}
