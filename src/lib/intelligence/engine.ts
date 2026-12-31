import { languageBreakdown, readmeInsights } from "../analytics";
import {
  EMPTY_ALIASES,
  excludedPath,
  isTestPath,
  normalizePath,
  resolveLocalImport,
} from "../impact/paths";
import { parseAliases } from "../impact/parser";
import { buildArchitectureModel } from "./architecture";
import { buildMermaidDiagrams } from "./diagrams";
import { buildFileExplanations, classifyFileRole } from "./explain";
import { buildProjectSummary } from "./project-summary";
import {
  detectFrameworks,
  detectLanguage,
  isConfigPath,
  isLockfilePath,
  isManifestPath,
  isSupportedAstPath,
  parseManifest,
  parsePythonSource,
  parseTypeScriptSource,
} from "./languages";
import {
  INTELLIGENCE_LIMITS,
  type AiExplanationResult,
  type BranchOption,
  type DetectedRoute,
  type FileIntelligence,
  type IntelligenceSnapshot,
  type ManifestInfo,
} from "./types";

export type RawTreeEntry = {
  path: string;
  sha: string;
  size: number;
  mode?: string;
};

/** Pure intelligence assembly from fetched repository metadata, tree, and bounded source blobs. */
export function buildIntelligenceSnapshot(input: {
  repository: string;
  description: string | null;
  defaultBranch: string;
  branch: string;
  branches: BranchOption[];
  commitSha: string;
  isPrivate: boolean;
  htmlUrl: string;
  stars: number;
  forks: number;
  languageBytes: Record<string, number>;
  treeEntries: RawTreeEntry[];
  treeTruncated: boolean;
  sources: Record<string, string>;
  configText?: string;
  readme?: { path: string; text: string } | null;
  warnings?: string[];
  fetchedBytes?: number;
  aiExplanation?: AiExplanationResult;
}): IntelligenceSnapshot {
  const warnings = [...(input.warnings ?? [])];
  const listed = input.treeEntries.slice(0, INTELLIGENCE_LIMITS.maxTreeFiles);
  if (input.treeTruncated) {
    warnings.push("GitHub truncated the recursive repository tree; deep files may be omitted.");
  }
  if (input.treeEntries.length > listed.length) {
    warnings.push(`Listed files capped at ${INTELLIGENCE_LIMITS.maxTreeFiles} tree entries.`);
  }

  const allPaths = listed.map((e) => e.path);
  const lockfiles = allPaths.filter(isLockfilePath);
  const configFiles = allPaths.filter(isConfigPath);
  const testFiles = allPaths.filter(isTestPath);

  const manifests: ManifestInfo[] = [];
  for (const path of allPaths.filter(isManifestPath)) {
    if (input.sources[path] !== undefined) {
      manifests.push(parseManifest(path, input.sources[path]!, lockfiles));
    }
  }

  const aliases =
    input.configText !== undefined
      ? parseAliases(input.configText)
      : { config: EMPTY_ALIASES, warnings: [] };
  for (const w of aliases.warnings) warnings.push(w);

  const sourcePathSet = new Set(allPaths.filter(isSupportedAstPath));
  const apiRoutes: DetectedRoute[] = [];

  type PartialParsed = {
    entry: RawTreeEntry;
    language: string;
    status: FileIntelligence["status"];
    reason: string;
    imports: FileIntelligence["imports"];
    symbols: FileIntelligence["symbols"];
    diagnostics: string[];
    linesOfCode?: number;
  };

  const prepped: PartialParsed[] = listed.map((entry) => {
    const language = detectLanguage(entry.path);
    const text = input.sources[entry.path];

    if (entry.mode === "120000") {
      return {
        entry,
        language,
        status: "excluded",
        reason: "Symlinks are not followed.",
        imports: [],
        symbols: [],
        diagnostics: [],
      };
    }
    if (normalizePath(entry.path) !== entry.path) {
      return {
        entry,
        language,
        status: "excluded",
        reason: "Non-normalized or unsafe path.",
        imports: [],
        symbols: [],
        diagnostics: [],
      };
    }
    if (excludedPath(entry.path)) {
      return {
        entry,
        language,
        status: "excluded",
        reason: "Dependency, build, or generated directory excluded from deep scan.",
        imports: [],
        symbols: [],
        diagnostics: [],
      };
    }
    if (!isSupportedAstPath(entry.path)) {
      return {
        entry,
        language,
        status: "unsupported",
        reason: `${language} AST extraction is outside the current TS/JS/Python parser scope; raw preview remains available.`,
        imports: [],
        symbols: [],
        diagnostics: [],
      };
    }
    if (text === undefined) {
      return {
        entry,
        language,
        status: entry.size > INTELLIGENCE_LIMITS.maxFileBytes ? "excluded" : "unavailable",
        reason:
          entry.size > INTELLIGENCE_LIMITS.maxFileBytes
            ? `Exceeds ${Math.round(INTELLIGENCE_LIMITS.maxFileBytes / 1024)} KB analysis limit.`
            : "Outside the 50-file deep analysis budget or failed to fetch.",
        imports: [],
        symbols: [],
        diagnostics: [],
      };
    }

    try {
      const parsed = entry.path.toLowerCase().endsWith(".py")
        ? parsePythonSource(entry.path, text)
        : parseTypeScriptSource(entry.path, text);

      apiRoutes.push(...parsed.routes);

      const imports = parsed.references.map((ref) => ({
        ...ref,
        ...(ref.specifier === "<nonliteral>"
          ? { target: null, reason: "Computed import/require cannot be resolved statically." }
          : resolveLocalImport(entry.path, ref.specifier, sourcePathSet, aliases.config)),
      }));

      return {
        entry,
        language,
        status: "analyzed",
        reason: parsed.diagnostics.length
          ? "Parsed with syntax diagnostics; inspect warnings."
          : "Analyzed from commit-pinned source.",
        imports,
        symbols: parsed.symbols,
        diagnostics: parsed.diagnostics,
        linesOfCode: parsed.linesOfCode,
      };
    } catch {
      return {
        entry,
        language,
        status: "unavailable",
        reason: "Static parser failed on this source.",
        imports: [],
        symbols: [],
        diagnostics: ["Source parsing failed."],
      };
    }
  });

  // Reverse dependency index
  const reverseDeps = new Map<string, string[]>();
  const edges: IntelligenceSnapshot["edges"] = [];
  for (const item of prepped) {
    for (const imp of item.imports) {
      if (!imp.target) continue;
      reverseDeps.set(imp.target, [...(reverseDeps.get(imp.target) ?? []), item.entry.path]);
      edges.push({
        from: item.entry.path,
        to: imp.target,
        specifier: imp.specifier,
        line: imp.line,
        kind: imp.kind,
        typeOnly: imp.typeOnly,
      });
    }
  }

  const files: FileIntelligence[] = prepped.map((item) => {
    const role = classifyFileRole(item.entry.path, item.symbols);
    const importedBy = [...new Set(reverseDeps.get(item.entry.path) ?? [])];
    const stem =
      item.entry.path
        .split("/")
        .pop()
        ?.replace(/\.[^.]+$/, "") ?? "";
    const relatedTests = [
      ...new Set([
        ...importedBy.filter((p) => isTestPath(p)),
        ...testFiles.filter((t) => {
          const tStem =
            t
              .split("/")
              .pop()
              ?.replace(/\.(?:test|spec)\.[^.]+$/, "") ?? "";
          return stem !== "index" && stem === tStem;
        }),
      ]),
    ];

    const explanations = buildFileExplanations({
      path: item.entry.path,
      language: item.language,
      role,
      status: item.status,
      reason: item.reason,
      symbols: item.symbols,
      imports: item.imports,
      importedBy,
      relatedTests,
      linesOfCode: item.linesOfCode,
    });

    return {
      path: item.entry.path,
      sha: item.entry.sha,
      size: item.entry.size,
      language: item.language,
      role,
      status: item.status,
      reason: item.reason,
      purpose: explanations.purpose,
      simpleExplanation: explanations.simpleExplanation,
      technicalExplanation: explanations.technicalExplanation,
      symbols: item.symbols,
      imports: item.imports,
      importedBy,
      relatedTests,
      linesOfCode: item.linesOfCode,
      diagnostics: item.diagnostics,
    };
  });

  const entryPoints = files
    .filter(
      (f) => f.role === "entrypoint" || f.path === "src/app/page.tsx" || f.path === "app/page.tsx",
    )
    .map((f) => f.path);

  const frameworks = detectFrameworks(manifests, allPaths);
  const architecture = buildArchitectureModel({
    files,
    manifests,
    apiRoutes,
    edges,
  });

  const eligibleCount = prepped.filter(
    (p) => isSupportedAstPath(p.entry.path) && !excludedPath(p.entry.path),
  ).length;
  const analyzedCount = files.filter((f) => f.status === "analyzed").length;
  const partial =
    input.treeTruncated ||
    input.treeEntries.length > listed.length ||
    analyzedCount < eligibleCount ||
    warnings.length > 0;

  const diagrams = buildMermaidDiagrams({
    repository: input.repository,
    nodes: architecture.nodes,
    archEdges: architecture.edges,
    files,
    entryPoints,
    apiRoutes,
    fileEdges: edges,
    partial,
  });

  const readmeMeta = input.readme
    ? readmeInsights(input.readme.path, input.readme.path, input.readme.text, null, false)
    : null;
  const languages = languageBreakdown(input.languageBytes);
  const projectSummary = buildProjectSummary({
    repository: input.repository,
    description: input.description,
    readmeText: input.readme?.text ?? null,
    languages,
    frameworks,
    manifests,
    databaseSignals: architecture.databaseSignals,
    authSignals: architecture.authSignals,
    entryPoints,
    apiRoutes,
    files,
    partial,
  });

  return {
    version: 2,
    repository: input.repository,
    description: input.description,
    defaultBranch: input.defaultBranch,
    branch: input.branch,
    branches: input.branches,
    commitSha: input.commitSha,
    fetchedAt: new Date().toISOString(),
    isPrivate: input.isPrivate,
    htmlUrl: input.htmlUrl,
    stars: input.stars,
    forks: input.forks,
    projectSummary,
    readmeSummary: readmeMeta
      ? {
          path: readmeMeta.path,
          words: readmeMeta.words,
          headings: readmeMeta.headings.slice(0, 15),
          excerpt: readmeMeta.text.slice(0, 500),
        }
      : null,
    languages,
    frameworks,
    manifests,
    lockfiles,
    entryPoints,
    apiRoutes,
    configFiles,
    testFiles,
    files,
    edges,
    architecture,
    diagrams,
    aiExplanation: input.aiExplanation ?? {
      status: "unconfigured",
      reason: "No server-side AI provider key is configured.",
      guidance:
        "Deterministic AST and architecture analysis is active. Set DEVLENS_AI_PROVIDER and DEVLENS_AI_API_KEY on the server to enable optional AI summaries.",
    },
    coverage: {
      treeFiles: input.treeEntries.length,
      listedFiles: listed.length,
      eligibleFiles: eligibleCount,
      analyzedFiles: analyzedCount,
      fetchedBytes:
        input.fetchedBytes ??
        Object.values(input.sources).reduce((sum, text) => sum + Buffer.byteLength(text), 0),
      treeTruncated: input.treeTruncated,
      partial,
    },
    limits: INTELLIGENCE_LIMITS,
    warnings,
  };
}
