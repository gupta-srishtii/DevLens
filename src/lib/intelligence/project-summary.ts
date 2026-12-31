import {
  isBoilerplateOrMetaPath,
  isPrimaryManifestPath,
  rankReadingCandidates,
} from "./reading-order";
import type {
  DetectedRoute,
  FileIntelligence,
  FileRole,
  ManifestInfo,
  ProjectFlowStage,
  ProjectReadingStep,
  ProjectSummary,
  TechBadge,
} from "./types";

function stripMarkdown(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|.*\|\s*$/gm, " ")
    .replace(/^\s*[-:| ]+\s*$/gm, " ")
    .replace(/[`*_>#~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeCliOrNoise(text: string, minLength = 24): boolean {
  const clean = text.trim();
  if (clean.length < minLength) return true;
  if (/^https?:\/\//i.test(clean)) return true;
  if (
    /^(?:\$\s*|>\s*)?(?:npm|pnpm|yarn|npx|bun|pip|python|py|git|curl|wget|docker|make|cargo|go)\s+/i.test(
      clean,
    )
  ) {
    return true;
  }
  const tokens = clean.split(/\s+/);
  const symbolLike = tokens.filter(
    (t) => /[={}[\]<>\\|]/.test(t) || t.startsWith("--") || t.startsWith("./"),
  ).length;
  return symbolLike > tokens.length * 0.22;
}

export function extractReadmeSections(readmeText: string | null): Map<string, string> {
  const sections = new Map<string, string>();
  if (!readmeText) return sections;
  const lines = readmeText.split(/\r?\n/);
  let currentHeading = "intro";
  let buffer: string[] = [];

  for (const line of lines) {
    const match = /^#{1,4}\s+(.+)$/.exec(line.trim());
    if (match?.[1]) {
      sections.set(currentHeading, buffer.join("\n").trim());
      currentHeading = match[1]
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  sections.set(currentHeading, buffer.join("\n").trim());
  return sections;
}

export function firstMeaningfulParagraph(raw: string | undefined): string {
  if (!raw) return "";
  const blocks = raw
    .split(/\n\s*\n/)
    .map((b) => stripMarkdown(b))
    .filter((b) => !looksLikeCliOrNoise(b));
  return blocks[0]?.slice(0, 320) ?? "";
}

export function extractReadmeBullets(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*+]\s+/.test(line))
    .map((line) => stripMarkdown(line.replace(/^[-*+]\s+/, "")))
    .filter((item) => item.length > 10 && item.length < 180 && !looksLikeCliOrNoise(item))
    .slice(0, 6);
}

export function extractCleanReadmeSignals(readmeText: string | null) {
  const sections = extractReadmeSections(readmeText);
  const introPara =
    firstMeaningfulParagraph(sections.get("intro")) ||
    firstMeaningfulParagraph(sections.get("overview")) ||
    firstMeaningfulParagraph(sections.get("about"));

  const problemKey = [...sections.keys()].find((k) =>
    /(?:problem|why|motivation|background|challenge)/i.test(k),
  );
  const problemPara = problemKey ? firstMeaningfulParagraph(sections.get(problemKey)) : "";

  const solutionKey = [...sections.keys()].find((k) =>
    /(?:solution|approach|what it does|overview|about)/i.test(k),
  );
  const solutionPara = solutionKey ? firstMeaningfulParagraph(sections.get(solutionKey)) : "";

  const howKey = [...sections.keys()].find((k) => /(?:how it works|architecture|flow)/i.test(k));
  const howPara = howKey ? firstMeaningfulParagraph(sections.get(howKey)) : "";

  const keyFeaturesKey = [...sections.keys()].find((k) =>
    /(?:feature|capability|capabilities|highlights|what it does|usage)/i.test(k),
  );
  const keyFeatures = extractReadmeBullets(
    keyFeaturesKey ? sections.get(keyFeaturesKey) : (readmeText ?? undefined),
  );

  return { sections, introPara, problemPara, solutionPara, howPara, keyFeatures };
}

export function roleToReadingMeta(
  path: string,
  role?: FileRole,
  type?: "file" | "dir",
): Omit<ProjectReadingStep, "path"> {
  if (type === "dir") {
    return {
      label: "Source Module Dir",
      reason: "Primary application directory containing implementation files.",
    };
  }
  if (isPrimaryManifestPath(path) || role === "manifest") {
    return {
      label: "Project Manifest",
      reason: "Declares runtime scripts, frameworks, and key packages.",
    };
  }
  if (
    role === "entrypoint" ||
    /(?:^|\/)(?:src\/app\/page|app\/page|index|main|app|server)\./i.test(path)
  ) {
    return {
      label: "Entrypoint",
      reason: "Where execution starts when the app or module loads.",
    };
  }
  if (role === "api-route" || /(?:^|\/)(?:api|routes?|controllers?)\//i.test(path)) {
    return {
      label: "Route / Handler",
      reason: "Translates incoming requests into core domain actions.",
    };
  }
  if (role === "service" || role === "lib" || role === "model") {
    return {
      label: "Core Logic",
      reason: "Contains reusable domain rules, data handling, and helpers.",
    };
  }
  if (role === "page" || role === "component" || role === "hook") {
    return {
      label: "UI Module",
      reason: "Renders interactive user interface views and client state.",
    };
  }
  if (role === "test") {
    return {
      label: "Verification",
      reason: "Shows concrete input and output expectations in automated tests.",
    };
  }
  return {
    label: isBoilerplateOrMetaPath(path) ? "Documentation" : "Source File",
    reason: isBoilerplateOrMetaPath(path)
      ? "Project reference file (no executable code files ranked higher)."
      : "Core repository source file outside boilerplate configs.",
  };
}

export function synthesizeProblemAndSolution(input: {
  repoShort: string;
  description: string | null;
  topics?: string[];
  readmeText: string | null;
  primaryLang?: string;
  frameworkNames: string[];
  analyzedCount: number;
  codeFileCount: number;
  entryPoints: string[];
  apiRoutes: DetectedRoute[];
  databaseSignals: string[];
  hasUi: boolean;
  partial?: boolean;
}) {
  const readmeSignals = extractCleanReadmeSignals(input.readmeText);
  const { introPara, problemPara, solutionPara, howPara, keyFeatures } = readmeSignals;
  const cleanDescription =
    input.description && !looksLikeCliOrNoise(input.description, 6)
      ? input.description.trim().replace(/\.$/, "") + "."
      : "";
  const cleanTopics = (input.topics ?? []).filter((t) => t.length > 1).slice(0, 4);

  const whatParts: string[] = [];
  if (cleanDescription) whatParts.push(cleanDescription);
  if (
    introPara &&
    (!cleanDescription ||
      !introPara.toLowerCase().includes(cleanDescription.toLowerCase().slice(0, 24)))
  ) {
    whatParts.push(introPara);
  }
  if (!whatParts.length) {
    whatParts.push(
      input.codeFileCount > 0 || input.frameworkNames.length > 0
        ? `${input.repoShort} is a ${input.primaryLang ?? "software"} repository${input.frameworkNames.length ? ` powered by ${input.frameworkNames.slice(0, 3).join(", ")}` : ""} spanning ${input.analyzedCount || input.codeFileCount} inspected code files.`
        : `${input.repoShort} has minimal documented metadata${input.primaryLang ? ` (primary language: ${input.primaryLang})` : ""}; open key source files to verify intent.`,
    );
  }
  const whatIsIt = whatParts.join(" ").slice(0, 420);

  // Problem Statement: README motivation -> domain description/topics -> code architecture clues -> explicit sparse notice
  let problemStatement: string;
  if (problemPara && !looksLikeCliOrNoise(problemPara)) {
    problemStatement = problemPara;
  } else if (cleanDescription && introPara && introPara !== problemPara) {
    problemStatement = `Aims to solve ${cleanDescription.replace(/\.$/, "").toLowerCase()}${cleanTopics.length ? ` across ${cleanTopics.join(", ")} workflows` : ""}, replacing ad-hoc manual setup.`;
  } else if (input.apiRoutes.length && input.hasUi) {
    problemStatement = `Users and teams need one cohesive application combining responsive UI screens with ${input.apiRoutes.length} validated API endpoint(s) without fragmented glue code.`;
  } else if (input.apiRoutes.length) {
    problemStatement = `Clients and downstream consumers need predictable HTTP endpoints (${input.apiRoutes.length} detected route handler(s)) rather than unvalidated manual handlers.`;
  } else if (
    input.frameworkNames.some((n) => /react|next|vue|svelte|astro|angular/i.test(n)) ||
    input.hasUi
  ) {
    problemStatement = `End-users need an interactive ${input.primaryLang ?? "frontend"} experience that coordinates UI components and state without cluttered manual DOM updates.`;
  } else if (cleanDescription) {
    problemStatement = `Addresses ${cleanDescription.replace(/\.$/, "")} cleanly in ${input.primaryLang ?? "application"} code without reinventing low-level boilerplate.`;
  } else if (cleanTopics.length) {
    problemStatement = `Targets ${cleanTopics.join(", ")} tasks with reusable ${input.primaryLang ?? "source"} modules instead of one-off scripts.`;
  } else {
    problemStatement = `Repository metadata is sparse (missing README problem section and description); likely organizes ${input.primaryLang ?? "source"} utilities into reusable modules.`;
  }

  // Solution: README solution/architecture -> concrete entrypoint/stack/DB evidence -> explicit sparse label (NEVER branch/root-entry filler!)
  let solution: string;
  if (
    solutionPara &&
    !looksLikeCliOrNoise(solutionPara) &&
    solutionPara.toLowerCase() !== introPara.toLowerCase()
  ) {
    solution = solutionPara;
  } else if (input.frameworkNames.length || input.entryPoints.length || input.apiRoutes.length) {
    solution = `${input.repoShort} implements this through a ${input.frameworkNames.slice(0, 2).join(" + ") || input.primaryLang || "modular"} codebase${input.analyzedCount ? ` (${input.analyzedCount} parsed modules)` : ""}${input.entryPoints.length ? `, starting from ${input.entryPoints[0]}` : ""}${input.apiRoutes.length ? ` with ${input.apiRoutes.length} route handler(s)` : ""}${input.databaseSignals.length ? ` backed by ${input.databaseSignals[0]}` : ""}.`;
  } else if (introPara) {
    solution = `${introPara.slice(0, 220)}${input.primaryLang ? ` Built primarily with ${input.primaryLang}.` : ""}`;
  } else if (keyFeatures.length) {
    solution = `Delivers capability through: ${keyFeatures.slice(0, 2).join("; ")}.`;
  } else if (cleanDescription) {
    solution = `Packages ${cleanDescription.replace(/\.$/, "").toLowerCase()} into inspectable ${input.primaryLang ?? "source"} files${input.codeFileCount ? ` (${input.codeFileCount} source items detected)` : ""}.`;
  } else {
    solution = `Sparse repository metadata limits automated architecture inference; start from the top ranked code files to verify exact runtime behavior.`;
  }

  const hasTextContext = Boolean(cleanDescription || introPara || problemPara || solutionPara);
  const strongCodeEvidence =
    input.analyzedCount >= 3 || (input.entryPoints.length > 0 && input.frameworkNames.length > 0);
  let confidence: ProjectSummary["confidence"];
  let confidenceReason: string;
  if (hasTextContext && strongCodeEvidence && !input.partial) {
    confidence = "high";
    confidenceReason =
      "High confidence: backed by repository description/README and deep source analysis.";
  } else if (!hasTextContext && input.analyzedCount === 0 && input.apiRoutes.length === 0) {
    confidence = "low";
    confidenceReason =
      "Low confidence (sparse metadata): missing descriptive README/summary and full AST depth.";
  } else if (input.partial) {
    confidence = "medium";
    confidenceReason =
      "Medium confidence (partial tree/structural mode): inferred from available manifests, README, and top files.";
  } else {
    confidence = "medium";
    confidenceReason = hasTextContext
      ? "Medium confidence: supported by README/description with lightweight or non-AST language files."
      : "Medium confidence: inferred from detected source modules and manifests without a descriptive README.";
  }

  return {
    whatIsIt,
    problemStatement,
    solution,
    howPara,
    keyFeatures,
    confidence,
    confidenceReason,
  };
}

/** Synthesizes a plain-English, evidence-backed Project Overview & Execution Flow from real repository data. */
export function buildProjectSummary(input: {
  repository: string;
  description: string | null;
  topics?: string[];
  readmeText: string | null;
  languages: { name: string; percentage: number }[];
  frameworks: { name: string; category: string; evidence: string }[];
  manifests: ManifestInfo[];
  databaseSignals: string[];
  authSignals: string[];
  entryPoints: string[];
  apiRoutes: DetectedRoute[];
  files: FileIntelligence[];
  partial?: boolean;
}): ProjectSummary {
  const primaryLang = input.languages[0]?.name;
  const frameworkNames = input.frameworks.map((f) => f.name);
  const repoShort = input.repository.split("/")[1] ?? input.repository;
  const analyzedFiles = input.files.filter((f) => f.status === "analyzed");
  const hasUi = input.files.some((f) => f.role === "page" || f.role === "component");
  const codeFileCount = input.files.filter(
    (f) => f.role !== "doc" && !isBoilerplateOrMetaPath(f.path),
  ).length;

  const synthesized = synthesizeProblemAndSolution({
    repoShort,
    description: input.description,
    topics: input.topics,
    readmeText: input.readmeText,
    primaryLang,
    frameworkNames,
    analyzedCount: analyzedFiles.length,
    codeFileCount,
    entryPoints: input.entryPoints,
    apiRoutes: input.apiRoutes,
    databaseSignals: input.databaseSignals,
    hasUi,
    partial: input.partial,
  });

  let keyFeatures = synthesized.keyFeatures;
  if (!keyFeatures.length) {
    const derived: string[] = [];
    if (input.entryPoints.length) {
      derived.push(`Boots through ${input.entryPoints.slice(0, 2).join(", ")}`);
    }
    if (input.apiRoutes.length) {
      derived.push(
        `Exposes ${input.apiRoutes.length} HTTP route(s) (${input.apiRoutes
          .slice(0, 2)
          .map((r) => `${r.method} ${r.path}`)
          .join(", ")})`,
      );
    }
    if (frameworkNames.length) {
      derived.push(`Built around ${frameworkNames.slice(0, 4).join(", ")}`);
    }
    if (input.databaseSignals.length) {
      derived.push(input.databaseSignals[0]!);
    }
    if (input.files.some((f) => f.role === "test")) {
      derived.push(
        `Backed by ${input.files.filter((f) => f.role === "test").length} automated test file(s)`,
      );
    }
    keyFeatures = derived.slice(0, 5);
  }

  // Color-coded Tech Stack Badges
  const techStack: TechBadge[] = [];
  const seenBadge = new Set<string>();
  const pushBadge = (label: string, category: TechBadge["category"], evidence: string) => {
    const key = label.toLowerCase();
    if (seenBadge.has(key)) return;
    seenBadge.add(key);
    techStack.push({ label, category, evidence });
  };

  for (const lang of input.languages.slice(0, 4)) {
    pushBadge(`${lang.name} ${lang.percentage.toFixed(0)}%`, "language", "GitHub Linguist");
  }
  for (const fw of input.frameworks) {
    const cat: TechBadge["category"] = /prisma|drizzle|mongoose|postgres|supabase|sql/i.test(
      `${fw.name} ${fw.category}`,
    )
      ? "database"
      : /auth/i.test(`${fw.name} ${fw.category}`)
        ? "auth"
        : /vitest|jest|playwright|pytest|test/i.test(`${fw.name} ${fw.category}`)
          ? "testing"
          : /docker|actions|tailwind|zod|typescript/i.test(fw.name)
            ? "tooling"
            : "framework";
    pushBadge(fw.name, cat, fw.evidence);
  }

  // Execution Flow Stages backed by real files
  const byRole = (roles: FileIntelligence["role"][]) =>
    input.files.filter((f) => roles.includes(f.role)).map((f) => f.path);

  const uiFiles = byRole(["page", "component", "hook", "style"]);
  const apiFiles = byRole(["api-route", "entrypoint"]);
  const serviceFiles = byRole(["service", "lib"]);
  const dataFiles = byRole(["model", "manifest", "config"]);
  const testFiles = byRole(["test"]);

  const flowStages: ProjectFlowStage[] = [];
  flowStages.push({
    id: "stage-input",
    title: "User / Caller Input",
    subtitle: input.apiRoutes.length ? "UI Action or Request" : "Module Invocation",
    layer: "frontend",
    files: uiFiles.length ? uiFiles.slice(0, 3) : input.entryPoints.slice(0, 2),
    summary:
      "A visitor or caller triggers an interactive view, form submission, or program entrypoint.",
  });

  if (uiFiles.length) {
    flowStages.push({
      id: "stage-ui",
      title: "Frontend UI Layer",
      subtitle: `${uiFiles.length} UI / Component file(s)`,
      layer: "frontend",
      files: uiFiles.slice(0, 5),
      summary: "Renders interactive screens, validates inputs, and dispatches requests downstream.",
    });
  }

  if (apiFiles.length || input.apiRoutes.length) {
    flowStages.push({
      id: "stage-api",
      title: "Router & API Layer",
      subtitle: input.apiRoutes.length
        ? `${input.apiRoutes.length} route(s) detected`
        : `${apiFiles.length} entry module(s)`,
      layer: "api",
      files: apiFiles.slice(0, 5),
      summary: input.apiRoutes.length
        ? `Dispatches HTTP endpoints (${input.apiRoutes
            .slice(0, 3)
            .map((r) => `${r.method} ${r.path}`)
            .join(", ")}) with server-side validation.`
        : "Coordinates application bootstrap, configuration parsing, and core execution routing.",
    });
  }

  if (serviceFiles.length) {
    flowStages.push({
      id: "stage-services",
      title: "Core Engine & Logic",
      subtitle: `${serviceFiles.length} service / lib file(s)`,
      layer: "services",
      files: serviceFiles.slice(0, 5),
      summary: "Runs business rules, transformations, computations, and external API integrations.",
    });
  }

  if (dataFiles.length || input.databaseSignals.length) {
    flowStages.push({
      id: "stage-data",
      title: "Storage & Manifests",
      subtitle: input.databaseSignals[0] ?? `${dataFiles.length} config/model file(s)`,
      layer: "data",
      files: dataFiles.slice(0, 5),
      summary: input.databaseSignals.length
        ? `Persists or queries structured records using ${input.databaseSignals.join(", ")}.`
        : "Provides manifests, typed configurations, and build settings.",
    });
  }

  if (testFiles.length || input.authSignals.length) {
    flowStages.push({
      id: "stage-external",
      title: "Output, Auth & Tests",
      subtitle: `${testFiles.length} test(s)${input.authSignals.length ? " · Auth guard" : ""}`,
      layer: "external",
      files: testFiles.slice(0, 4),
      summary:
        "Returns final responses/UI output while automated tests and auth checks guard behavior.",
    });
  }

  const howItWorks =
    synthesized.howPara && !looksLikeCliOrNoise(synthesized.howPara)
      ? synthesized.howPara
      : `Execution moves through ${flowStages.length} inspected stage(s): ${flowStages.map((s) => s.title).join(" -> ")}.`;

  // "Start reading here" curated student/dev path: penalize dotfiles/LICENSE/README, prioritize entrypoints/routes/core/manifests
  const candidateFiles = new Map<
    string,
    { path: string; role?: FileRole; importedByCount?: number; symbolsCount?: number }
  >();
  for (const manifest of input.manifests) {
    candidateFiles.set(manifest.path, { path: manifest.path, role: "manifest" });
  }
  for (const file of input.files) {
    if (file.status === "excluded") continue;
    candidateFiles.set(file.path, {
      path: file.path,
      role: file.role,
      importedByCount: file.importedBy.length,
      symbolsCount: file.symbols.length,
    });
  }

  const ranked = rankReadingCandidates([...candidateFiles.values()], 4);
  const startReadingHere: ProjectReadingStep[] = ranked.map((item) => {
    const meta = roleToReadingMeta(item.path, item.role, "file");
    return { path: item.path, label: meta.label, reason: meta.reason };
  });

  const citations = [
    ...new Set([
      ...(input.readmeText ? ["README.md"] : []),
      ...input.manifests.slice(0, 2).map((m) => m.path),
      ...input.entryPoints.slice(0, 2),
      ...input.apiRoutes.slice(0, 2).map((r) => `${r.file}:L${r.line}`),
    ]),
  ].slice(0, 6);

  return {
    whatIsIt: synthesized.whatIsIt,
    problemStatement: synthesized.problemStatement,
    solution: synthesized.solution,
    howItWorks,
    keyFeatures,
    techStack,
    flowStages,
    startReadingHere,
    citations,
    confidence: synthesized.confidence,
    confidenceReason: synthesized.confidenceReason,
  };
}
