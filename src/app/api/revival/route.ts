import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, guardRequest } from "@/lib/api";
import { repositorySchema } from "@/lib/repository";
import { analyzeRepoRevival } from "@/lib/revival/github";
import { getSession } from "@/lib/auth/session";
import { verifyUserRepositoryAccess } from "@/lib/auth/github-app";

export const maxDuration = 60;
export const runtime = "nodejs";

const branchSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9._/-]+$/, "Invalid branch name.")
  .refine((val) => !val.includes(".."), "Invalid branch name.");

export async function GET(request: Request) {
  try {
    guardRequest(request);
    const params = new URL(request.url).searchParams;
    const ref = repositorySchema.parse(params.get("repo"));
    const branch = params.get("branch") ? branchSchema.parse(params.get("branch")) : undefined;

    const session = await getSession();
    if (session) {
      const access = await verifyUserRepositoryAccess(ref, session.accessToken);
      const report = await analyzeRepoRevival(ref, {
        branch,
        token: session.accessToken,
        allowPrivate: access.private,
      });
      return NextResponse.json(report, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const report = await analyzeRepoRevival(ref, { branch });
    return NextResponse.json(report, {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (error) {
    return apiError(error);
  }
}
