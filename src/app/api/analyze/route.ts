import { NextResponse } from "next/server";
import { repositorySchema } from "@/lib/repository";
import { analyzeRepository } from "@/lib/github/analyze";
import { apiError, guardRequest } from "@/lib/api";
import { getSession } from "@/lib/auth/session";
import { verifyUserRepositoryAccess } from "@/lib/auth/github-app";

export const maxDuration = 60;
export async function GET(request: Request) {
  try {
    guardRequest(request);
    const ref = repositorySchema.parse(new URL(request.url).searchParams.get("repo"));
    const session = await getSession();
    if (session) {
      const access = await verifyUserRepositoryAccess(ref, session.accessToken);
      const data = await analyzeRepository(ref, {
        token: session.accessToken,
        allowPrivate: access.private,
      });
      return NextResponse.json(data, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    return NextResponse.json(await analyzeRepository(ref), {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (error) {
    return apiError(error);
  }
}
