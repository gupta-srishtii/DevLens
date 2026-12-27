import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import {
  fetchUserInstallations,
  fetchUserRepositories,
  readGitHubAppConfig,
} from "@/lib/auth/github-app";
import { getSession, toPublicSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cfg = readGitHubAppConfig();
    const session = await getSession();
    const publicSession = toPublicSession(session);

    let repositories: Awaited<ReturnType<typeof fetchUserRepositories>> = [];
    let installations: Awaited<ReturnType<typeof fetchUserInstallations>>["installations"] = [];

    if (session) {
      const [repos, inst] = await Promise.all([
        fetchUserRepositories(session.accessToken).catch(() => []),
        fetchUserInstallations(session.accessToken),
      ]);
      repositories = repos;
      installations = inst.installations;
    }

    return NextResponse.json(
      {
        ...publicSession,
        app: {
          configured: cfg.configured,
          appReady: cfg.appReady,
          slug: cfg.slug,
          missingFields: cfg.missingFields,
          installUrl: `https://github.com/apps/${encodeURIComponent(cfg.slug)}/installations/new`,
        },
        repositories,
        installations,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return apiError(error);
  }
}
