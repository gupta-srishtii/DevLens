import "server-only";
import { z } from "zod";
import {
  github,
  GitHubError,
  optionalResource,
  repoPath,
  resolveGitHubToken,
} from "../github/client";
import { cachePublicFile } from "../github/blob-cache";
import { languagesSchema, readmeSchema, repoSchema } from "../github/schemas";
import type { RepositoryRef } from "../repository";
import { excludedPath, isTestPath, normalizePath } from "../impact/paths";
import { buildIntelligenceSnapshot, type RawTreeEntry } from "./engine";
import { isManifestPath, isSupportedAstPath } from "./languages";
import { prioritizeTreeForBlobFetch } from "./reading-order";
import { INTELLIGENCE_LIMITS, type IntelligenceSnapshot } from "./types";
import { generateAiExplanation } from "../ai/explainer";

const SNAPSHOT_TTL_MS = 5 * 60_000;
const SNAPSHOT_STALE_MS = 20 * 60_000;
const MAX_CACHED_SNAPSHOTS = 40;
const publicSnapshotCache = new Map<string, { snapshot: IntelligenceSnapshot; cachedAt: number }>();

export function clearPublicIntelligenceCache(): void {
  publicSnapshotCache.clear();
}

function getCachedPublicSnapshot(key: string, maxAgeMs: number): IntelligenceSnapshot | undefined {
  const entry = publicSnapshotCache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.cachedAt > maxAgeMs) {
    if (Date.now() - entry.cachedAt > SNAPSHOT_STALE_MS) {
      publicSnapshotCache.delete(key);
    }
    return undefined;
  }
  publicSnapshotCache.delete(key);
  publicSnapshotCache.set(key, entry);
  return entry.snapshot;
}

function setCachedPublicSnapshot(key: string, snapshot: IntelligenceSnapshot): void {
  if (snapshot.isPrivate) return;
  if (publicSnapshotCache.has(key)) publicSnapshotCache.delete(key);
  else if (publicSnapshotCache.size >= MAX_CACHED_SNAPSHOTS) {
    const oldest = publicSnapshotCache.keys().next().value;
    if (oldest) publicSnapshotCache.delete(oldest);
  }
  publicSnapshotCache.set(key, { snapshot, cachedAt: Date.now() });
}

function formatRetryLabel(retryAt?: string): string {
  if (!retryAt) return "shortly";
  const parsed = new Date(retryAt);
  if (Number.isNaN(parsed.getTime())) return retryAt;
  return parsed.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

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
const branchListSchema = z.array(z.object({ name: z.string() }));

/** Fetches bounded commit-pinned repository data and builds a full IntelligenceSnapshot. */
export async function analyzeRepoIntelligence(
  ref: RepositoryRef,
  options: {
    branch?: string;
    focusPath?: string;
    token?: string;
    allowPrivate?: boolean;
    includeAi?: boolean;
    allowPrivateAi?: boolean;
  } = {},
): Promise<IntelligenceSnapshot> {
  const signal = AbortSignal.timeout(INTELLIGENCE_LIMITS.maxDurationMs);
  const base = repoPath(ref.owner, ref.repo);
  const token = options.token;
  const cacheKey = `${ref.fullName}@${options.branch?.trim() || "default"}@${options.focusPath ?? ""}`;

  if (!token && !options.allowPrivate && process.env.VITEST !== "true") {
    const cached = getCachedPublicSnapshot(cacheKey, SNAPSHOT_TTL_MS);
    if (cached && (!options.includeAi || cached.aiExplanation.status === "ready")) {
      return cached;
    }
  }

  try {
    const repo = await github(base, repoSchema, { signal, noStore: Boolean(token), token });
    if (repo.private && !options.allowPrivate) {
      throw new GitHubError(
        "This repository is private. Connect your GitHub account with DevLens installation access to inspect it.",
        403,
        "PRIVATE_REPOSITORY",
      );
    }

    const targetBranch = options.branch?.trim() || repo.default_branch;
    const warnings: string[] = [];

    const [branchesRaw, languageData, readmeRaw] = await Promise.all([
      optionalResource(
        "Branches",
        () => github(`${base}/branches?per_page=30`, branchListSchema, { signal, token }),
        warnings,
      ),
      optionalResource(
        "Languages",
        () => github(`${base}/languages`, languagesSchema, { signal, token }),
        warnings,
      ),
      optionalResource(
        "README",
        () => github(`${base}/readme`, readmeSchema, { signal, token }),
        warnings,
      ),
    ]);

    const branchRef = await github(
      `${base}/git/ref/heads/${encodeURIComponent(targetBranch)}`,
      z.object({ object: z.object({ sha }) }),
      { signal, token },
    );
    const commitSha = branchRef.object.sha;
    const commit = await github(
      `${base}/git/commits/${commitSha}`,
      z.object({ tree: z.object({ sha }) }),
      { signal, token },
    );
    const tree = await github(`${base}/git/trees/${commit.tree.sha}?recursive=1`, treeSchema, {
      signal,
      maxBytes: 4_000_000,
      token,
    });

    const blobs: RawTreeEntry[] = tree.tree
      .filter((entry) => entry.type === "blob")
      .map((entry) => ({
        path: entry.path,
        sha: entry.sha,
        size: entry.size ?? 0,
        mode: entry.mode,
      }));

    const listed = blobs.slice(0, INTELLIGENCE_LIMITS.maxTreeFiles);
    const eligibleSources = listed.filter(
      (entry) =>
        entry.mode !== "120000" &&
        normalizePath(entry.path) === entry.path &&
        !excludedPath(entry.path) &&
        entry.size <= INTELLIGENCE_LIMITS.maxFileBytes &&
        (isSupportedAstPath(entry.path) || isManifestPath(entry.path)),
    );

    // Prioritize manifests, entry points, routes, regular code (via reading-order score), then tests
    const manifests = prioritizeTreeForBlobFetch(
      eligibleSources.filter((f) => isManifestPath(f.path)),
    );
    const nonTests = prioritizeTreeForBlobFetch(
      eligibleSources.filter((f) => !isManifestPath(f.path) && !isTestPath(f.path)),
    );
    const tests = prioritizeTreeForBlobFetch(eligibleSources.filter((f) => isTestPath(f.path)));
    const focusEntry = options.focusPath
      ? eligibleSources.filter((f) => f.path === options.focusPath)
      : [];

    // Rate-limit-aware file budget: keep unauthenticated public calls compact (<=18 blobs)
    const effectiveToken = resolveGitHubToken(token);
    const hasServerOrUserToken = Boolean(effectiveToken);
    const effectiveMaxFiles = hasServerOrUserToken ? INTELLIGENCE_LIMITS.maxFiles : 18;

    const toFetch = [
      ...new Set([
        ...focusEntry,
        ...manifests.slice(0, 4),
        ...nonTests.slice(0, effectiveMaxFiles - 4),
        ...tests.slice(0, 4),
        ...nonTests.slice(effectiveMaxFiles - 4),
      ]),
    ].slice(0, effectiveMaxFiles);

    const sources: Record<string, string> = Object.create(null);
    let fetchedBytes = 0;
    let reservedBytes = 0;
    let rateLimited = false;
    let rateLimitResetAt: string | undefined;

    const readBlob = async (entry: Pick<RawTreeEntry, "sha" | "size">) => {
      const data = await github(`${base}/git/blobs/${entry.sha}`, blobSchema, {
        signal,
        maxBytes: 180_000,
        token,
      });
      if (data.encoding !== "base64" || data.size > INTELLIGENCE_LIMITS.maxFileBytes) {
        throw new Error("Blob unsupported");
      }
      const buf = Buffer.from(data.content, "base64");
      if (buf.length > INTELLIGENCE_LIMITS.maxFileBytes || buf.includes(0)) {
        throw new Error("Binary or oversized blob");
      }
      fetchedBytes += buf.length;
      return new TextDecoder("utf-8", { fatal: true }).decode(buf);
    };

    let configText: string | undefined;
    const configEntry = listed.find(
      (e) =>
        /^(?:tsconfig|jsconfig)\.json$/.test(e.path) &&
        e.mode !== "120000" &&
        e.size <= INTELLIGENCE_LIMITS.maxFileBytes,
    );
    if (configEntry) {
      try {
        reservedBytes += configEntry.size;
        configText = await readBlob(configEntry);
      } catch (err) {
        if (err instanceof GitHubError && err.status === 429) {
          rateLimited = true;
          rateLimitResetAt = err.retryAt;
        } else {
          warnings.push(
            "Root tsconfig/jsconfig could not be read; path aliases may be unresolved.",
          );
        }
      }
    }

    let cursor = 0;
    async function worker() {
      while (cursor < toFetch.length) {
        const item = toFetch[cursor++]!;
        if (signal.aborted || rateLimited) continue;
        if (reservedBytes + item.size > INTELLIGENCE_LIMITS.maxTotalBytes) continue;
        reservedBytes += item.size;
        try {
          const text = await readBlob(item);
          sources[item.path] = text;
          if (!repo.private) {
            cachePublicFile(
              repo.full_name,
              item.path,
              text,
              `${repo.html_url}/blob/${targetBranch}/${item.path}`,
            );
          }
        } catch (err) {
          if (err instanceof GitHubError && err.status === 429) {
            rateLimited = true;
            rateLimitResetAt = err.retryAt ?? rateLimitResetAt;
          }
        }
      }
    }

    await Promise.all([worker(), worker(), worker()]);

    if (rateLimited) {
      warnings.push(
        `GitHub rate limit reached while reading source blobs (resets ${formatRetryLabel(rateLimitResetAt)}); showing structural & partial AST analysis.`,
      );
    }

    const readmeText =
      readmeRaw?.encoding === "base64" && readmeRaw.content
        ? Buffer.from(readmeRaw.content, "base64").toString("utf8").slice(0, 60_000)
        : null;

    const branches = (branchesRaw ?? [{ name: repo.default_branch }]).map((b) => ({
      name: b.name,
      isDefault: b.name === repo.default_branch,
    }));
    if (!branches.some((b) => b.name === targetBranch)) {
      branches.unshift({ name: targetBranch, isDefault: targetBranch === repo.default_branch });
    }

    const snapshot = buildIntelligenceSnapshot({
      repository: repo.full_name,
      description: repo.description,
      defaultBranch: repo.default_branch,
      branch: targetBranch,
      branches,
      commitSha,
      isPrivate: repo.private,
      htmlUrl: repo.html_url,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      languageBytes: languageData ?? {},
      treeEntries: blobs,
      treeTruncated: tree.truncated,
      sources,
      configText,
      readme: readmeRaw && readmeText !== null ? { path: readmeRaw.path, text: readmeText } : null,
      warnings,
      fetchedBytes,
    });

    if (options.includeAi) {
      snapshot.aiExplanation = await generateAiExplanation(snapshot, {
        allowPrivateAi: Boolean(options.allowPrivateAi),
      });
    }

    if (!repo.private && !token) {
      setCachedPublicSnapshot(cacheKey, snapshot);
    }

    return snapshot;
  } catch (err) {
    if (
      err instanceof GitHubError &&
      err.code === "RATE_LIMITED" &&
      !token &&
      !options.allowPrivate
    ) {
      const stale = getCachedPublicSnapshot(cacheKey, SNAPSHOT_STALE_MS);
      if (stale) {
        return {
          ...stale,
          warnings: [
            ...stale.warnings,
            `GitHub rate limit reached (resets ${formatRetryLabel(err.retryAt)}); serving cached public intelligence snapshot.`,
          ],
        };
      }
    }
    throw err;
  }
}
