import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, guardRequest } from "@/lib/api";
import { repositorySchema } from "@/lib/repository";
import { requireSession, verifyCsrf } from "@/lib/auth/session";
import { verifyUserRepositoryAccess } from "@/lib/auth/github-app";
import {
  listGuardianEvents,
  listMonitoredReposForUser,
  removeMonitoredRepo,
  upsertMonitoredRepo,
} from "@/lib/storage/store";
import { GitHubError } from "@/lib/github/client";

export const runtime = "nodejs";

const enableSchema = z.object({
  repository: z.string().min(3).max(300),
  installationId: z.number().int().positive().nullable().optional(),
  rules: z
    .object({
      checkImports: z.boolean().default(true),
      checkSecrets: z.boolean().default(true),
      checkConfig: z.boolean().default(true),
      publishCheckRuns: z.boolean().default(true),
    })
    .default({ checkImports: true, checkSecrets: true, checkConfig: true, publishCheckRuns: true }),
});

export async function GET(request: Request) {
  try {
    guardRequest(request);
    const session = await requireSession();
    const monitored = listMonitoredReposForUser(session.userId);
    const events = listGuardianEvents(monitored.map((m) => m.repoFullName));
    return NextResponse.json(
      { monitored, events },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    guardRequest(request);
    const session = await requireSession();
    verifyCsrf(request, session);
    const body = enableSchema.parse(await request.json());
    const ref = repositorySchema.parse(body.repository);
    const access = await verifyUserRepositoryAccess(ref, session.accessToken);
    if (!access.canPush && !access.canAdmin) {
      throw new GitHubError(
        "Push Guardian requires write or maintainer permission on the target repository.",
        403,
        "INSUFFICIENT_PERMISSION",
      );
    }

    const record = {
      repoFullName: ref.fullName,
      ownerLogin: ref.owner,
      installationId: body.installationId ?? null,
      enabledByUserId: session.userId,
      enabledByLogin: session.login,
      enabledAt: new Date().toISOString(),
      rules: body.rules,
    };
    upsertMonitoredRepo(record);
    return NextResponse.json({ monitored: record });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    guardRequest(request);
    const session = await requireSession();
    verifyCsrf(request, session);
    const repoParam = new URL(request.url).searchParams.get("repo");
    const ref = repositorySchema.parse(repoParam);
    const removed = removeMonitoredRepo(ref.fullName, session.userId);
    if (!removed) {
      throw new GitHubError(
        "Monitored repository entry not found for your account.",
        404,
        "NOT_FOUND",
      );
    }
    return NextResponse.json({ removed: ref.fullName });
  } catch (error) {
    return apiError(error);
  }
}
