import type { Analysis } from "../types";
import { detectLanguage } from "./languages";
import { roleToReadingMeta, synthesizeProblemAndSolution } from "./project-summary";
import {
  isBoilerplateOrMetaPath,
  isPrimaryManifestPath,
  rankReadingCandidates,
} from "./reading-order";
import type {
  ArchitectureEdge,
  ArchitectureLayer,
  ArchitectureNode,
  FileIntelligence,
  FileRole,
  INTELLIGENCE_LIMITS,
  IntelligenceSnapshot,
  ProjectFlowStage,
  ProjectSummary,
  TechBadge,
} from "./types";

const FALLBACK_LIMITS: typeof INTELLIGENCE_LIMITS = {
  maxFiles: 50,
  maxFileBytes: 90_000,
  maxTotalBytes: 2_000_000,
  maxTreeFiles: 2_000,
  maxPathDepth: 14,
  maxDurationMs: 28_000,
};

function inferRootRole(name: string, type: "file" | "dir"): FileRole {
  const lower = name.toLowerCase();
  if (type === "dir") {
    if (/^(?:app|pages|components|client|frontend)$/.test(lower)) return "page";
    if (/^(?:api|routes|controllers)$/.test(lower)) return "api-route";
    if (/^(?:server|backend|src|core|lib|services)$/.test(lower)) return "service";
    if (/^(?:tests?|__tests__|e2e|spec)$/.test(lower)) return "test";
    if (/^(?:docs?)$/.test(lower)) return "doc";
    return "lib";
  }
  if (isPrimaryManifestPath(lower)) return "manifest";
  if (/^(?:main|index|app|server|manage)\.[a-z0-9]+$/i.test(lower)) return "entrypoint";
  if (/\.md$/i.test(lower) || isBoilerplateOrMetaPath(lower)) return "doc";
  return "lib";
}

/**
 * Synthesizes a clean ProjectSummary from baseline Analysis when deep AST analysis
 * is unavailable or rate-limited. Eliminates boilerplate file ordering and branch/file-count filler.
 */
export function synthesizeAnalysisSummary(
  analysis: Analysis,
  options?: { reason?: string },
): ProjectSummary {
  const repo = analysis.repository;
  const files = analysis.files ?? [];
  const primaryLang = analysis.languages?.[0]?.name ?? repo.language ?? undefined;
  const frameworkNames = analysis.technologies.map((t) => t.name);

  const candidates = files
    .filter((f) => f.type === "file" || f.type === "dir")
    .map((f) => ({
      path: f.path,
      type: f.type === "dir" ? ("dir" as const) : ("file" as const),
      role: inferRootRole(f.path, f.type === "dir" ? "dir" : "file"),
    }));

  const ranked = rankReadingCandidates(candidates, 3);
  const startReadingHere = ranked.map((item) => {
    const meta = roleToReadingMeta(item.path, item.role, item.type);
    return { path: item.path, label: meta.label, reason: meta.reason };
  });

  const codeEntries = candidates.filter(
    (c) => c.type === "dir" || !isBoilerplateOrMetaPath(c.path),
  );

  const synthesized = synthesizeProblemAndSolution({
    repoShort: repo.name,
    description: repo.description,
    topics: repo.topics,
    readmeText: analysis.readme?.text ?? null,
    primaryLang,
    frameworkNames,
    analyzedCount: 0,
    codeFileCount: codeEntries.length,
    entryPoints: candidates
      .filter((c) => c.role === "entrypoint" || isPrimaryManifestPath(c.path))
      .map((c) => c.path),
    apiRoutes: [],
    databaseSignals: [],
    hasUi: candidates.some((c) => c.role === "page" || c.role === "component"),
    partial: true,
  });

  const techStack: TechBadge[] = [
    ...(analysis.languages ?? []).slice(0, 4).map((l) => ({
      label: `${l.name} ${l.percentage.toFixed(0)}%`,
      category: "language" as const,
      evidence: "GitHub Linguist",
    })),
    ...analysis.technologies.slice(0, 5).map((t) => ({
      label: t.name,
      category: "framework" as const,
      evidence: t.evidence,
    })),
  ];

  const hasDeepFiles = codeEntries.length > 0;
  const stageFiles = startReadingHere.map((s) => s.path);
  const flowStages: ProjectFlowStage[] = [
    {
      id: "stage-structural-entry",
      title: "Root Entrypoints & Manifests",
      subtitle: stageFiles[0] ? `Starts at ${stageFiles[0]}` : "Top-level directory",
      layer: "frontend",
      files: stageFiles.slice(0, 2),
      summary: hasDeepFiles
        ? `Primary entrypoints and top-level structure detected from repository root (${options?.reason ? "structural mode" : "baseline snapshot"}).`
        : "Top-level repository metadata loaded; inspect files directly in Code Explorer.",
    },
    ...(codeEntries.some((c) => c.role === "service" || c.role === "api-route" || c.role === "lib")
      ? [
          {
            id: "stage-structural-core",
            title: "Core Modules & Folders",
            subtitle: `${codeEntries.length} non-boilerplate root entry(s)`,
            layer: "services" as const,
            files: codeEntries.slice(0, 4).map((c) => c.path),
            summary:
              "Core directories and code modules detected at root; open Code Explorer to browse internal files.",
          },
        ]
      : []),
    ...(analysis.technologies.length
      ? [
          {
            id: "stage-structural-runtime",
            title: "Runtime & Tooling",
            subtitle: analysis.technologies
              .slice(0, 2)
              .map((t) => t.name)
              .join(" · "),
            layer: "data" as const,
            files: analysis.technologies.map((t) => t.evidence).slice(0, 3),
            summary: `Detected ecosystem indicators: ${analysis.technologies.map((t) => t.name).join(", ")}.`,
          },
        ]
      : []),
  ];

  const confidence: ProjectSummary["confidence"] =
    !analysis.readme && !repo.description && codeEntries.length < 2
      ? "low"
      : options?.reason
        ? "low"
        : synthesized.confidence;

  const confidenceReason = options?.reason
    ? `Low confidence (structural fallback): ${options.reason}`
    : synthesized.confidenceReason;

  return {
    whatIsIt: synthesized.whatIsIt,
    problemStatement: synthesized.problemStatement,
    solution: synthesized.solution,
    howItWorks: `Structural outline (${flowStages.length} layer(s)) built from root files and README metadata while deep AST source blobs are unavailable.`,
    keyFeatures: synthesized.keyFeatures,
    techStack,
    flowStages,
    startReadingHere,
    citations: [
      ...new Set([
        ...(analysis.readme ? [analysis.readme.path] : []),
        ...startReadingHere.map((s) => s.path),
      ]),
    ].slice(0, 6),
    confidence,
    confidenceReason,
  };
}

/**
 * Builds a clean structural IntelligenceSnapshot from a verified Analysis object when
 * /api/intelligence is rate-limited or degraded, keeping diagrams and Bento usable.
 */
export function buildStructuralFallbackSnapshot(
  analysis: Analysis,
  reason = "Deep AST blob fetches throttled by GitHub rate limit.",
): IntelligenceSnapshot {
  const repo = analysis.repository;
  const projectSummary = synthesizeAnalysisSummary(analysis, { reason });
  const rootEntries = analysis.files ?? [];

  const fileIntel: FileIntelligence[] = rootEntries
    .filter((f) => f.type === "file")
    .slice(0, 30)
    .map((f) => {
      const role = inferRootRole(f.path, "file");
      return {
        path: f.path,
        sha: f.sha,
        size: f.size,
        language: detectLanguage(f.path),
        role,
        status: "unavailable" as const,
        reason: "Structural fallback active (AST blob fetch skipped during rate limit).",
        purpose: `${f.path} (root ${role} entry).`,
        simpleExplanation: `Top-level repository file detected via GitHub contents API.`,
        technicalExplanation: `Open in Code Explorer to fetch raw contents safely.`,
        symbols: [],
        imports: [],
        importedBy: [],
        relatedTests: [],
        diagnostics: [],
      };
    });

  const nodes: ArchitectureNode[] = [];
  const dirGroups = new Map<ArchitectureLayer, string[]>();
  const addLayerPath = (layer: ArchitectureLayer, p: string) => {
    dirGroups.set(layer, [...(dirGroups.get(layer) ?? []), p]);
  };

  for (const entry of rootEntries) {
    if (entry.type !== "dir" && isBoilerplateOrMetaPath(entry.path)) continue;
    const role = inferRootRole(entry.path, entry.type === "dir" ? "dir" : "file");
    if (role === "page") addLayerPath("frontend", entry.path);
    else if (role === "api-route") addLayerPath("api", entry.path);
    else if (role === "test") addLayerPath("tests", entry.path);
    else if (role === "manifest") addLayerPath("config", entry.path);
    else addLayerPath("backend", entry.path);
  }

  for (const [layer, paths] of dirGroups.entries()) {
    nodes.push({
      id: `layer-${layer}`,
      label:
        layer === "frontend"
          ? "Frontend / App Structure"
          : layer === "api"
            ? "API / Route Folders"
            : layer === "tests"
              ? "Test Suites"
              : layer === "config"
                ? "Manifests & Configs"
                : "Core Modules & Root Files",
      layer,
      paths,
      description: `Structural layer inferred from root paths (${paths.slice(0, 3).join(", ")}).`,
      evidence: paths.slice(0, 4),
      confidence: "low",
    });
  }

  const edges: ArchitectureEdge[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.push({
      id: `struct-edge-${i}`,
      from: nodes[i]!.id,
      to: nodes[i + 1]!.id,
      label: "structural link",
      kind: "imports",
      evidence: ["Root directory layout"],
    });
  }

  const mermaidLines = ["flowchart LR"];
  for (const node of nodes) {
    mermaidLines.push(
      `  ${node.id.replace(/[^a-zA-Z0-9_]/g, "_")}["${node.label} (${node.paths.length})"]`,
    );
  }
  for (const edge of edges) {
    mermaidLines.push(
      `  ${edge.from.replace(/[^a-zA-Z0-9_]/g, "_")} -->|"${edge.label}"| ${edge.to.replace(/[^a-zA-Z0-9_]/g, "_")}`,
    );
  }

  return {
    version: 2,
    repository: repo.full_name,
    description: repo.description,
    defaultBranch: repo.default_branch,
    branch: repo.default_branch,
    branches: [{ name: repo.default_branch, isDefault: true }],
    commitSha: "structural-fallback",
    fetchedAt: analysis.fetchedAt,
    isPrivate: repo.private,
    htmlUrl: repo.html_url,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    projectSummary,
    readmeSummary: analysis.readme
      ? {
          path: analysis.readme.path,
          words: analysis.readme.words,
          headings: analysis.readme.headings.slice(0, 15),
          excerpt: analysis.readme.text.slice(0, 500),
        }
      : null,
    languages: analysis.languages ?? [],
    frameworks: analysis.technologies.map((t) => ({
      name: t.name,
      category: "ecosystem",
      evidence: t.evidence,
    })),
    manifests: [],
    lockfiles: rootEntries.filter((f) => /lock|go\.sum/i.test(f.name)).map((f) => f.path),
    entryPoints: projectSummary.startReadingHere.map((s) => s.path),
    apiRoutes: [],
    configFiles: rootEntries
      .filter((f) => /config|tsconfig|package\.json/i.test(f.name))
      .map((f) => f.path),
    testFiles: rootEntries.filter((f) => /test|spec/i.test(f.name)).map((f) => f.path),
    files: fileIntel,
    edges: [],
    architecture: {
      layers: nodes.map((n) => n.layer),
      nodes,
      edges,
      summary:
        "Structural architecture map built from root entries, README, and language metadata while AST blob inspection was throttled.",
      databaseSignals: [],
      authSignals: [],
      confidenceNote:
        "Low confidence structural fallback: AST imports and file bodies were not fetched due to rate limiting.",
    },
    diagrams: [
      {
        id: "structural-architecture",
        title: "Structural Layer Map (Rate-Limit Fallback)",
        kind: "architecture",
        code: mermaidLines.join("\n"),
        summary: `Displays ${nodes.length} structural group(s) detected from root contents and README.`,
        confidence: "low",
        limitations: [
          reason,
          "Cross-module AST import edges require an available GitHub API budget.",
        ],
        evidenceCount: rootEntries.length,
      },
    ],
    aiExplanation: {
      status: "unconfigured",
      reason: "Structural fallback active during GitHub API throttling.",
      guidance:
        "Configure a server-side GITHUB_TOKEN or retry after the rate-limit reset window to restore deep AST inspection.",
    },
    coverage: {
      treeFiles: rootEntries.length,
      listedFiles: rootEntries.length,
      eligibleFiles: fileIntel.length,
      analyzedFiles: 0,
      fetchedBytes: 0,
      treeTruncated: true,
      partial: true,
    },
    limits: FALLBACK_LIMITS,
    warnings: [reason],
  };
}
