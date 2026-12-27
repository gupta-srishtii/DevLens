import "server-only";
import { z } from "zod";
import { github, GitHubError, repoPath } from "../github/client";
import { repoSchema } from "../github/schemas";
import type { RepositoryRef } from "../repository";
import { buildGraph } from "./build";
import { excludedPath, isSourcePath, isTestPath, normalizePath } from "./paths";
import {
  IMPACT_LIMITS,
  type ImpactFile,
  type ImpactSnapshot,
  type PullRequestContext,
} from "./types";

const sha = z.string().regex(/^[a-f\d]{40,64}$/i);
const treeSchema = z.object({
  truncated: z.boolean(),
  tree: z.array(
    z.object({
      path: z.string(),
      type: z.string(),
      mode: z.string(),
      sha,
      size: z.number().nonnegative().optional(),
    }),
  ),
});
const blobSchema = z.object({
  sha,
  encoding: z.string(),
  content: z.string(),
  size: z.number().nonnegative(),
});
const prSchema = z.object({
  number: z.number(),
  title: z.string(),
  html_url: z.string(),
  changed_files: z.number(),
  base: z.object({ sha, repo: z.object({ full_name: z.string(), private: z.boolean() }) }),
  head: z.object({ sha }),
});
const prFilesSchema = z.array(
  z.object({
    filename: z.string(),
    previous_filename: z.string().optional(),
    status: z.string(),
    additions: z.number(),
    deletions: z.number(),
  }),
);
const cache = new Map<string, { expires: number; snapshot: ImpactSnapshot }>();

export async function fetchPullRequest(
  ref: RepositoryRef,
  number: number,
  signal: AbortSignal,
): Promise<PullRequestContext> {
  const base = `${repoPath(ref.owner, ref.repo)}/pulls/${number}`;
  const get = () => github(base, prSchema, { signal, noStore: true });
  const pr = await get();
  if (pr.base.repo.private || pr.base.repo.full_name.toLowerCase() !== ref.fullName.toLowerCase())
    throw new GitHubError(
      "The pull request base must be the selected public repository.",
      403,
      "INVALID_PR_BASE",
    );
  const files = await github(`${base}/files?per_page=100&page=1`, prFilesSchema, {
    signal,
    noStore: true,
  });
  const after = await get();
  if (
    after.head.sha !== pr.head.sha ||
    after.base.sha !== pr.base.sha ||
    after.changed_files !== pr.changed_files
  )
    throw new GitHubError(
      "This pull request changed while its file list was being read. Try again.",
      409,
      "PR_CHANGED",
    );
  return {
    number: pr.number,
    title: pr.title,
    url: pr.html_url,
    baseSha: pr.base.sha,
    headSha: pr.head.sha,
    changedFilesTotal: pr.changed_files,
    files: files.map((file) => ({
      path: file.filename,
      previousPath: file.previous_filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
    })),
    capped: pr.changed_files > files.length,
    note: "Dependency evidence uses the PR base commit, not the head or merge result. Additions and newly introduced imports may be absent; renames map through the previous path. The first 100 changed files are retrieved. Metadata is rechecked for concurrent changes; GitHub does not provide an atomic PR snapshot.",
  };
}

export async function analyzeImpact(
  ref: RepositoryRef,
  prNumber?: number,
  focus?: string,
): Promise<ImpactSnapshot> {
  const signal = AbortSignal.timeout(IMPACT_LIMITS.maxDurationMs);
  const base = repoPath(ref.owner, ref.repo);
  const repo = await github(base, repoSchema, { signal, noStore: true });
  if (repo.private)
    throw new GitHubError(
      "Change Impact Lab supports public repositories only.",
      403,
      "PRIVATE_REPOSITORY",
    );
  const pullRequest = prNumber ? await fetchPullRequest(ref, prNumber, signal) : null;
  const commitSha =
    pullRequest?.baseSha ??
    (
      await github(
        `${base}/git/ref/heads/${encodeURIComponent(repo.default_branch)}`,
        z.object({ object: z.object({ sha }) }),
        { signal },
      )
    ).object.sha;
  const cacheKey = `${repo.full_name.toLowerCase()}:${commitSha}:${focus ?? ""}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return { ...cached.snapshot, pullRequest };
  const commit = await github(
    `${base}/git/commits/${commitSha}`,
    z.object({ tree: z.object({ sha }) }),
    { signal },
  );
  const tree = await github(`${base}/git/trees/${commit.tree.sha}?recursive=1`, treeSchema, {
    signal,
    maxBytes: 4_000_000,
  });
  const warnings: string[] = [];
  const allBlobs = tree.tree.filter((entry) => entry.type === "blob");
  const listed = allBlobs.slice(0, IMPACT_LIMITS.maxTreeFiles);
  const files: ImpactFile[] = listed.map((entry) => {
    let status: ImpactFile["status"] = "excluded";
    let reason = "Source retrieval budget not allocated to this file.";
    if (!isSourcePath(entry.path)) {
      status = "unsupported";
      reason = "Only JavaScript/TypeScript source modules are supported; this file is not parsed.";
    } else if (entry.mode === "120000") reason = "Symlink sources are not followed.";
    else if (normalizePath(entry.path) !== entry.path)
      reason = "Unsafe or non-normalized repository path.";
    else if (excludedPath(entry.path))
      reason = "Generated, dependency, declaration or build-output path excluded.";
    else if (entry.path.split("/").length > IMPACT_LIMITS.maxPathDepth)
      reason = `Path exceeds ${IMPACT_LIMITS.maxPathDepth} levels.`;
    else if ((entry.size ?? IMPACT_LIMITS.maxFileBytes + 1) > IMPACT_LIMITS.maxFileBytes)
      reason = "File exceeds the 80 KB source limit or has unknown size.";
    else {
      status = "unavailable";
      reason = "Eligible source pending retrieval.";
    }
    return {
      path: entry.path,
      sha: entry.sha,
      size: entry.size ?? 0,
      status,
      reason,
      isTest: isTestPath(entry.path),
    };
  });
  if (tree.truncated)
    warnings.push("GitHub truncated the recursive tree; files and import targets may be missing.");
  if (allBlobs.length > files.length)
    warnings.push(`Only the first ${IMPACT_LIMITS.maxTreeFiles} tree files are listed.`);
  const eligible = files.filter((file) => file.status === "unavailable");
  const tests = eligible.filter((file) => file.isTest);
  const regular = eligible.filter((file) => !file.isTest);
  const priority = [
    ...regular.slice(0, 30),
    ...tests.slice(0, 10),
    ...regular.slice(30),
    ...tests.slice(10),
  ];
  const focusFile = eligible.find((file) => file.path === focus);
  const selected = [...new Set([...(focusFile ? [focusFile] : []), ...priority])].slice(
    0,
    IMPACT_LIMITS.maxFiles,
  );
  for (const file of eligible)
    if (!selected.includes(file)) {
      file.status = "excluded";
      file.reason =
        "Outside the 40-file source budget; focus this file to include it in a new analysis.";
    }
  if (eligible.length > selected.length)
    warnings.push(
      `Parsed source is capped at ${IMPACT_LIMITS.maxFiles} files; reverse-dependent coverage is incomplete.`,
    );
  const sources: Record<string, string> = Object.create(null);
  let fetchedBytes = 0;
  let reservedBytes = 0;
  let stop = false;
  const readBlob = async (file: Pick<ImpactFile, "sha" | "size">) => {
    const data = await github(`${base}/git/blobs/${file.sha}`, blobSchema, {
      signal,
      maxBytes: 160_000,
    });
    if (
      data.sha !== file.sha ||
      data.encoding !== "base64" ||
      data.size !== file.size ||
      data.size > IMPACT_LIMITS.maxFileBytes
    )
      throw new Error("Blob identity, encoding or size is unsupported.");
    const bytes = Buffer.from(data.content, "base64");
    if (
      bytes.length > IMPACT_LIMITS.maxFileBytes ||
      bytes.length !== data.size ||
      bytes.includes(0)
    )
      throw new Error("Blob size or binary content is unsupported.");
    fetchedBytes += bytes.length;
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  };
  let configText: string | undefined;
  const config = listed.find(
    (entry) =>
      /^(?:tsconfig|jsconfig)\.json$/.test(entry.path) &&
      entry.mode !== "120000" &&
      (entry.size ?? Infinity) <= IMPACT_LIMITS.maxFileBytes,
  );
  if (config) {
    try {
      reservedBytes += config.size ?? 0;
      configText = await readBlob({ sha: config.sha, size: config.size ?? 0 });
    } catch {
      warnings.push("Root config could not be retrieved; aliases may be unresolved.");
    }
  }
  let cursor = 0;
  async function worker() {
    while (cursor < selected.length) {
      const file = selected[cursor++]!;
      if (signal.aborted || stop) {
        file.reason = "Analysis deadline or upstream rate limit prevented retrieval.";
        continue;
      }
      if (reservedBytes + file.size > IMPACT_LIMITS.maxTotalBytes) {
        file.status = "excluded";
        file.reason = "Total 1.5 MB source byte budget reached.";
        continue;
      }
      reservedBytes += file.size;
      try {
        sources[file.path] = await readBlob(file);
      } catch (error) {
        file.reason =
          error instanceof GitHubError
            ? error.message
            : "Source is not a supported UTF-8 text blob.";
        if (error instanceof GitHubError && error.status === 429) {
          stop = true;
          warnings.push(
            "GitHub rate limit reached; remaining source retrieval stopped. Retry after the API reset.",
          );
        }
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  if (signal.aborted)
    warnings.push("The 25-second retrieval deadline was reached; this graph is partial.");
  const unavailable = selected.filter((file) => sources[file.path] === undefined);
  if (unavailable.length)
    warnings.push(
      `${unavailable.length} selected source files could not be read. Inspect their file status for evidence.`,
    );
  const snapshot = buildGraph(
    {
      version: 2,
      mode: "live",
      repository: repo.full_name,
      commitSha,
      branch: pullRequest ? `PR #${pullRequest.number} base` : repo.default_branch,
      fetchedAt: new Date().toISOString(),
      files,
      warnings,
      coverage: {
        treeFiles: allBlobs.length,
        listedFiles: files.length,
        eligibleFiles: eligible.length,
        parsedFiles: 0,
        fetchedBytes,
        treeTruncated: tree.truncated,
        partial: tree.truncated || allBlobs.length > files.length || unavailable.length > 0,
      },
      limits: IMPACT_LIMITS,
      pullRequest: null,
    },
    sources,
    configText,
  );
  for (const [key, item] of cache) if (item.expires < Date.now()) cache.delete(key);
  if (!snapshot.coverage.partial) {
    if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, { expires: Date.now() + 300_000, snapshot });
  }
  return { ...snapshot, pullRequest };
}
