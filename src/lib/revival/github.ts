import "server-only";
import { z } from "zod";
import { github, repoPath } from "../github/client";
import type { RepositoryRef } from "../repository";
import { analyzeRepoIntelligence } from "../intelligence/github";
import { getLatestRevivalSnapshot, saveRevivalSnapshot } from "../storage/store";
import { runRepoRevival } from "./rules";
import type { RevivalReport } from "./types";

const sha = z.string().regex(/^[a-f\d]{40,64}$/i);
const blobSchema = z.object({
  sha,
  encoding: z.string(),
  content: z.string(),
  size: z.number().nonnegative(),
});

/** Executes Repo Revival diagnostics against a public or authorized private repository. */
export async function analyzeRepoRevival(
  ref: RepositoryRef,
  options: { branch?: string; token?: string; allowPrivate?: boolean } = {},
): Promise<RevivalReport> {
  const snapshot = await analyzeRepoIntelligence(ref, {
    branch: options.branch,
    token: options.token,
    allowPrivate: options.allowPrivate,
    includeAi: false,
  });

  // Read up to 15 analyzed files for line-level secret & env checks
  const base = repoPath(ref.owner, ref.repo);
  const sources: Record<string, string> = {};
  const toScan = snapshot.files.filter((f) => f.status === "analyzed").slice(0, 15);
  await Promise.all(
    toScan.map(async (file) => {
      try {
        const blob = await github(`${base}/git/blobs/${file.sha}`, blobSchema, {
          token: options.token,
          maxBytes: 160_000,
        });
        if (blob.encoding === "base64") {
          const buf = Buffer.from(blob.content, "base64");
          if (!buf.includes(0)) sources[file.path] = buf.toString("utf8");
        }
      } catch {
        // Optional blob read failure leaves secret scan for that file uninspected
      }
    }),
  );

  const previous = getLatestRevivalSnapshot(snapshot.repository, snapshot.commitSha);
  const report = runRepoRevival(
    snapshot,
    sources,
    previous && previous.overallScore !== null
      ? {
          commitSha: previous.commitSha,
          analyzedAt: previous.createdAt,
          overallScore: previous.overallScore,
        }
      : null,
  );

  saveRevivalSnapshot({
    id: `${snapshot.repository}:${snapshot.commitSha}:${Date.now()}`,
    repoFullName: snapshot.repository,
    commitSha: snapshot.commitSha,
    overallScore: report.overallScore,
    categoryScores: Object.fromEntries(report.categoryScores.map((c) => [c.category, c.score])),
    findingCounts: report.counts,
    createdAt: report.analyzedAt,
  });

  return report;
}
