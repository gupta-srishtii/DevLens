import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, guardRequest } from "@/lib/api";
import { impactRequestSchema } from "@/lib/impact/input";
import { analyzeImpact } from "@/lib/impact/github";
import { normalizePath } from "@/lib/impact/paths";

export const maxDuration = 45;
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    guardRequest(request);
    const params = new URL(request.url).searchParams;
    const input = impactRequestSchema.parse({
      repository: params.get("repo") ?? undefined,
      pullRequest: params.get("pr") ?? undefined,
    });
    const focus = params.has("focus")
      ? z
          .string()
          .min(1)
          .max(1000)
          .refine((path) => normalizePath(path) === path, "Invalid focus file path.")
          .parse(params.get("focus"))
      : undefined;
    return NextResponse.json(await analyzeImpact(input.ref, input.pr?.number, focus), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return apiError(error);
  }
}
