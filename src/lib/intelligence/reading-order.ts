import type { FileRole } from "./types";

const BOILERPLATE_BASENAMES = new Set([
  ".gitignore",
  ".gitattributes",
  ".gitmodules",
  ".editorconfig",
  ".dockerignore",
  ".eslintignore",
  ".prettierignore",
  ".npmignore",
  ".nvmrc",
  ".node-version",
  ".python-version",
  "license",
  "license.md",
  "license.txt",
  "copying",
  "copying.md",
  "notice",
  "authors",
  "contributors",
  "code_of_conduct.md",
  "contributing.md",
  "security.md",
  "changelog",
  "changelog.md",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  "poetry.lock",
  "pipfile.lock",
  "cargo.lock",
  "go.sum",
  "composer.lock",
  "gemfile.lock",
]);

const PRIMARY_MANIFEST_BASENAMES = new Set([
  "package.json",
  "pyproject.toml",
  "requirements.txt",
  "cargo.toml",
  "go.mod",
  "pom.xml",
  "composer.json",
  "gemfile",
]);

export type ReadingCandidate = {
  path: string;
  role?: FileRole;
  type?: "file" | "dir";
  importedByCount?: number;
  symbolsCount?: number;
};

/**
 * Returns true when a file is repository boilerplate/meta (dotfiles, LICENSE, lockfiles,
 * CI workflows, or generic markdown docs) that should not displace real code or manifests.
 */
export function isBoilerplateOrMetaPath(path: string): boolean {
  const lower = path.toLowerCase().replace(/^\/+/, "");
  const base = lower.split("/").pop() ?? lower;
  if (BOILERPLATE_BASENAMES.has(base)) return true;
  if (/^readme(?:\.[a-z0-9]+)?$/i.test(base)) return true;
  if (/^license(?:\.[a-z0-9]+)?$/i.test(base)) return true;
  if (lower.startsWith(".github/") || lower.startsWith(".vscode/") || lower.startsWith(".idea/")) {
    return true;
  }
  if (/^\.(?:eslint|prettier|stylelint|babelrc|browserslist|swcrc|env\.example)/.test(base)) {
    return true;
  }
  if (/^(?:eslint|prettier)\.config\.[cm]?[jt]s$/i.test(base)) {
    return true;
  }
  if (/\.(?:png|jpe?g|gif|webp|ico|svg|woff2?|ttf|eot|mp4|webm|pdf|zip)$/i.test(base)) {
    return true;
  }
  return false;
}

export function isPrimaryManifestPath(path: string): boolean {
  const base = (path.toLowerCase().split("/").pop() ?? path.toLowerCase()).trim();
  return PRIMARY_MANIFEST_BASENAMES.has(base);
}

/**
 * Scores files and root entries for developer onboarding order ("Read These 3 Files First").
 * Strongly prioritizes real entrypoints, routes, core modules, and project manifests while
 * penalizing boilerplate dotfiles, LICENSE, README, lockfiles, and CI config.
 */
export function scoreReadingPriority(candidate: ReadingCandidate): number {
  const lower = candidate.path.toLowerCase().replace(/^\/+/, "");
  const base = lower.split("/").pop() ?? lower;

  // Root or directory entries when inspecting root contents cleanly
  if (candidate.type === "dir") {
    if (/^(?:src|app|server|backend|api|core|lib|services|routes|pages|client)$/.test(lower)) {
      return 68;
    }
    if (/^(?:components|modules|pkg|cmd|internal|packages)$/.test(lower)) {
      return 56;
    }
    if (lower.startsWith(".")) return -180;
    if (/^(?:docs|tests?|__tests__|e2e|assets|public|static)$/.test(lower)) return 15;
    return 28;
  }

  // Boilerplate/meta penalty
  if (isBoilerplateOrMetaPath(candidate.path)) {
    if (/^readme/i.test(base)) return -140;
    if (base.startsWith("license")) return -220;
    if (lower.startsWith(".git") || base.startsWith(".git")) return -240;
    return -180;
  }

  let score = 20;

  // Primary entrypoints
  if (
    /(?:^|\/)(?:src\/app\/page|app\/page|src\/pages\/index|pages\/index|src\/main|main|src\/index|index|src\/app|app|server|src\/server|manage|app\/main)\.(?:tsx?|jsx?|mjs|cjs|py|go|rs|html)$/i.test(
      lower,
    )
  ) {
    score += 120;
  } else if (candidate.role === "entrypoint") {
    score += 110;
  } else if (candidate.role === "page") {
    score += 95;
  }

  // App / server routes & controllers
  if (
    /(?:^|\/)(?:api\/.+\/route|routes?\/|routers?\/|controllers?\/|handlers?\/)/.test(lower) ||
    candidate.role === "api-route"
  ) {
    score += 92;
  }

  // Core modules & services
  if (candidate.role === "service" || candidate.role === "lib" || candidate.role === "model") {
    score += 78;
  } else if (candidate.role === "component" || candidate.role === "hook") {
    score += 65;
  } else if (/^(?:src|app|server|backend|api|core|services|lib|modules)\//.test(lower)) {
    score += 62;
  }

  // Project manifests (valuable architecture anchor, ranked right alongside code)
  if (isPrimaryManifestPath(candidate.path) || candidate.role === "manifest") {
    score += 74;
  }

  // Tests & styles are lower than primary implementation but way above boilerplate
  if (candidate.role === "test" || /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(lower)) {
    score -= 10;
  }
  if (candidate.role === "doc" || lower.endsWith(".md")) {
    score -= 90;
  }
  if (candidate.role === "config" && !isPrimaryManifestPath(candidate.path)) {
    score -= 20;
  }

  // Mild structural bonuses for shallow depth & reverse dependencies
  const depth = lower.split("/").length;
  score -= Math.max(0, depth - 2) * 3;
  score += Math.min(25, (candidate.importedByCount ?? 0) * 6);
  score += Math.min(10, candidate.symbolsCount ?? 0);

  return score;
}

/**
 * Ranks candidates for "Read These 3 Files First", omitting boilerplate/meta files whenever
 * enough real source/manifest/directory candidates exist.
 */
export function rankReadingCandidates<T extends ReadingCandidate>(candidates: T[], limit = 4): T[] {
  if (!candidates.length) return [];
  const scored = candidates
    .map((item) => ({
      item,
      score: scoreReadingPriority(item),
      boilerplate: item.type !== "dir" && isBoilerplateOrMetaPath(item.path),
    }))
    .sort((a, b) => b.score - a.score || a.item.path.localeCompare(b.item.path));

  const realCandidates = scored.filter((s) => !s.boilerplate);
  if (realCandidates.length >= limit || realCandidates.length > 0) {
    // Only backfill from docs/boilerplate if fewer than limit real files exist AND zero code files
    const chosen = realCandidates.slice(0, limit).map((s) => s.item);
    if (chosen.length >= limit) return chosen;
    const backfill = scored
      .filter((s) => s.boilerplate && /^readme/i.test(s.item.path.split("/").pop() ?? ""))
      .slice(0, Math.max(0, Math.min(1, limit - chosen.length)))
      .map((s) => s.item);
    return [...chosen, ...backfill];
  }

  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * Orders source tree entries prior to rate-limit blob slicing so entrypoints, routes,
 * core source modules, and manifests are always fetched before dotfiles or tests.
 */
export function prioritizeTreeForBlobFetch<T extends { path: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    const diff = scoreReadingPriority({ path: b.path }) - scoreReadingPriority({ path: a.path });
    return diff !== 0 ? diff : a.path.localeCompare(b.path);
  });
}
