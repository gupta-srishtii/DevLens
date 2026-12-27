import "server-only";
import { z } from "zod";
import { github, repoPath } from "../github/client";
import { getInstallationToken } from "../auth/github-app";
import { getMonitoredRepo, saveGuardianEvent, type GuardianScanEvent } from "../storage/store";
import { scanChangedFiles } from "./scanner";

const sha = z.string().regex(/^[a-f\d]{40,64}$/i);
const treeSchema = z.object({
  tree: z.array(z.object({ path: z.string(), type: z.string() })),
});
const prFilesSchema = z.array(
  z.object({
    filename: z.string(),
    status: z.string(),
  }),
);
const contentFileSchema = z.object({
  encoding: z.string().optional(),
  content: z.string().optional(),
  size: z.number(),
});

async function fetchRepoFileContent(
  owner: string,
  repo: string,
  filePath: string,
  refSha: string,
  token: string,
): Promise<string | undefined> {
  try {
    const encoded = filePath.split("/").map(encodeURIComponent).join("/");
    const res = await github(
      `${repoPath(owner, repo)}/contents/${encoded}?ref=${encodeURIComponent(refSha)}`,
      contentFileSchema,
      { token, noStore: true },
    );
    if (res.encoding !== "base64" || !res.content || res.size > 90_000) return undefined;
    const buf = Buffer.from(res.content, "base64");
    return buf.includes(0) ? undefined : buf.toString("utf8");
  } catch {
    return undefined;
  }
}

async function publishCheckRun(input: {
  owner: string;
  repo: string;
  headSha: string;
  conclusion: "success" | "action_required" | "neutral";
  summary: string;
  findingsCount: number;
  token: string;
}): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(input.owner)}/${encodeURIComponent(input.repo)}/check-runs`,
      {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${input.token}`,
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2026-03-10",
          "User-Agent": "DevLens-Repository-Intelligence",
        },
        body: JSON.stringify({
          name: "DevLens Push Guardian",
          head_sha: input.headSha,
          status: "completed",
          conclusion: input.conclusion,
          output: {
            title:
              input.findingsCount === 0
                ? "All DevLens static checks passed"
                : `${input.findingsCount} finding(s) detected`,
            summary: input.summary,
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) return undefined;
    const parsed = z.object({ html_url: z.string().optional() }).safeParse(await res.json());
    return parsed.success ? parsed.data.html_url : undefined;
  } catch {
    return undefined;
  }
}

/** Processes a verified push or PR webhook event for a monitored repository. */
export async function processGuardianEvent(input: {
  repoFullName: string;
  eventType: "push" | "pull_request" | "manual";
  deliveryId: string;
  branch: string;
  commitSha: string;
  prNumber?: number;
  changedPaths: { path: string; status: string }[];
  installationId?: number;
  userToken?: string;
}): Promise<GuardianScanEvent | null> {
  const monitored = getMonitoredRepo(input.repoFullName);
  if (!monitored && input.eventType !== "manual") {
    return null;
  }

  const [owner, repo] = input.repoFullName.split("/");
  if (!owner || !repo) return null;

  const installId = input.installationId ?? monitored?.installationId ?? undefined;
  const installToken = installId ? await getInstallationToken(installId) : null;
  const token = installToken ?? input.userToken;

  let changedFiles: { path: string; status: string; content?: string }[] = input.changedPaths.slice(
    0,
    25,
  );
  let repoFiles: Set<string> | undefined;

  if (token) {
    if (input.prNumber && changedFiles.length === 0) {
      try {
        const prFiles = await github(
          `${repoPath(owner, repo)}/pulls/${input.prNumber}/files?per_page=30`,
          prFilesSchema,
          { token, noStore: true },
        );
        changedFiles = prFiles.map((f) => ({ path: f.filename, status: f.status }));
      } catch {
        // Proceed with empty changedFiles if unreachable
      }
    }

    try {
      const commit = await github(
        `${repoPath(owner, repo)}/git/commits/${input.commitSha}`,
        z.object({ tree: z.object({ sha }) }),
        { token, noStore: true },
      );
      const tree = await github(
        `${repoPath(owner, repo)}/git/trees/${commit.tree.sha}?recursive=1`,
        treeSchema,
        { token, noStore: true },
      );
      repoFiles = new Set(tree.tree.filter((e) => e.type === "blob").map((e) => e.path));
    } catch {
      repoFiles = undefined;
    }

    await Promise.all(
      changedFiles.slice(0, 15).map(async (f) => {
        if (f.status === "removed") return;
        f.content = await fetchRepoFileContent(owner, repo, f.path, input.commitSha, token);
      }),
    );
  }

  const result = scanChangedFiles({ changedFiles, repoFiles });

  let checkRunUrl: string | undefined;
  if (installToken && monitored?.rules.publishCheckRuns) {
    checkRunUrl = await publishCheckRun({
      owner,
      repo,
      headSha: input.commitSha,
      conclusion: result.conclusion,
      summary: result.summary,
      findingsCount: result.findings.length,
      token: installToken,
    });
  }

  const event: GuardianScanEvent = {
    id: `${input.repoFullName}:${input.deliveryId}`,
    repoFullName: input.repoFullName,
    eventType: input.eventType,
    deliveryId: input.deliveryId,
    branch: input.branch,
    commitSha: input.commitSha,
    prNumber: input.prNumber,
    conclusion: result.conclusion,
    summary: result.summary,
    findings: result.findings,
    checkRunUrl,
    createdAt: new Date().toISOString(),
  };

  saveGuardianEvent(event);
  return event;
}
