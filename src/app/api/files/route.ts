import { NextResponse } from "next/server";
import { filePathSchema, repositorySchema } from "@/lib/repository";
import { repositoryContents } from "@/lib/github/files";
import { apiError, guardRequest } from "@/lib/api";
import { getSession } from "@/lib/auth/session";
import { verifyUserRepositoryAccess } from "@/lib/auth/github-app";

export async function GET(request: Request) {
  try {
    guardRequest(request);
    const params = new URL(request.url).searchParams;
    const ref = repositorySchema.parse(params.get("repo"));
    const path = filePathSchema.parse(params.get("path") ?? "");
    const session = await getSession();
    if (session) {
      const access = await verifyUserRepositoryAccess(ref, session.accessToken);
      return NextResponse.json(
        await repositoryContents(ref, path, {
          token: session.accessToken,
          allowPrivate: access.private,
        }),
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    return NextResponse.json(await repositoryContents(ref, path), {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (error) {
    return apiError(error);
  }
}
