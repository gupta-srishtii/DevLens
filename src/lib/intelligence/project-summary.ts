import type {
  DetectedRoute,
  FileIntelligence,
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
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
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

function extractReadmeSections(readmeText: string | null): Map<string, string> {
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

function firstMeaningfulParagraph(raw: string | undefined): string {
  if (!raw) return "";
  const blocks = raw
    .split(/\n\s*\n/)
    .map((b) => stripMarkdown(b))
    .filter((b) => !looksLikeCliOrNoise(b));
  return blocks[0]?.slice(0, 320) ?? "";
}

function extractBullets(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*+]\s+/.test(line))
    .map((line) => stripMarkdown(line.replace(/^[-*+]\s+/, "")))
    .filter((item) => item.length > 10 && item.length < 180 && !looksLikeCliOrNoise(item))
    .slice(0, 6);
}

/** Synthesizes a plain-English, evidence-backed Project Overview & Execution Flow from real repository data. */
export function buildProjectSummary(input: {
  repository: string;
  description: string | null;
  readmeText: string | null;
  languages: { name: string; percentage: number }[];
  frameworks: { name: string; category: string; evidence: string }[];
  manifests: ManifestInfo[];
  databaseSignals: string[];
  authSignals: string[];
  entryPoints: string[];
  apiRoutes: DetectedRoute[];
  files: FileIntelligence[];
}): ProjectSummary {
  const sections = extractReadmeSections(input.readmeText);
  const introPara =
    firstMeaningfulParagraph(sections.get("intro")) ||
    firstMeaningfulParagraph(sections.get("overview")) ||
    firstMeaningfulParagraph(sections.get("about"));

  const primaryLang = input.languages[0]?.name;
  const frameworkNames = input.frameworks.map((f) => f.name);
  const repoShort = input.repository.split("/")[1] ?? input.repository;
  const analyzedFiles = input.files.filter((f) => f.status === "analyzed");

  const whatParts: string[] = [];
  if (input.description && !looksLikeCliOrNoise(input.description, 6)) {
    whatParts.push(input.description.trim().replace(/\.$/, "") + ".");
  }
  if (
    introPara &&
    (!input.description ||
      !introPara.toLowerCase().includes(input.description.toLowerCase().slice(0, 24)))
  ) {
    whatParts.push(introPara);
  }
  if (!whatParts.length) {
    whatParts.push(
      `${repoShort} is a ${primaryLang ?? "software"} project${frameworkNames.length ? ` powered by ${frameworkNames.slice(0, 3).join(", ")}` : ""} that structures logic across ${analyzedFiles.length || input.files.length} source files.`,
    );
  }
  const whatIsIt = whatParts.join(" ").slice(0, 420);

  // Human-readable Problem Statement (strictly synthesized — never raw CLI/snippet dumps)
  const problemKey = [...sections.keys()].find((k) =>
    /(?:problem|why|motivation|background|challenge)/i.test(k),
  );
  const problemPara = problemKey ? firstMeaningfulParagraph(sections.get(problemKey)) : "";
  const hasUi = input.files.some((f) => f.role === "page" || f.role === "component");
  const problemStatement =
    problemPara && !looksLikeCliOrNoise(problemPara)
      ? problemPara
      : input.apiRoutes.length && hasUi
        ? `Teams and end-users need one unified web application that pairs responsive UI views with reliable backend endpoints without duplicating validation or state handling.`
        : input.apiRoutes.length
          ? `Clients and services need predictable, structured HTTP APIs (${input.apiRoutes.length} route handler(s)) instead of ad-hoc endpoints and fragile glue code.`
          : frameworkNames.some((n) => /react|next|vue|svelte/i.test(n))
            ? `Users need a fast, structured interface that turns complex ${primaryLang ?? "application"} state and workflows into intuitive interactive screens.`
            : `Developers solving tasks in ${primaryLang ?? "software projects"} need reusable, modular building blocks instead of repeating fragile one-off scripts.`;

  // Solution & How It Works
  const solutionKey = [...sections.keys()].find((k) =>
    /(?:solution|approach|what it does)/i.test(k),
  );
  const solutionPara = solutionKey ? firstMeaningfulParagraph(sections.get(solutionKey)) : "";
  const solution =
    solutionPara && !looksLikeCliOrNoise(solutionPara)
      ? solutionPara
      : `${repoShort} solves this with a layered ${frameworkNames.slice(0, 2).join(" + ") || primaryLang || "modular"} architecture across ${analyzedFiles.length} analyzed files${input.entryPoints.length ? `, starting from ${input.entryPoints[0]}` : ""}${input.apiRoutes.length ? ` and handling ${input.apiRoutes.length} HTTP endpoint(s)` : ""}${input.databaseSignals.length ? ` backed by ${input.databaseSignals[0]}` : ""}.`;

  const howKey = [...sections.keys()].find((k) => /(?:how it works|architecture|flow)/i.test(k));
  const howPara = howKey ? firstMeaningfulParagraph(sections.get(howKey)) : "";

  const keyFeaturesKey = [...sections.keys()].find((k) =>
    /(?:feature|capability|capabilities|highlights|what it does|usage)/i.test(k),
  );
  let keyFeatures = extractBullets(keyFeaturesKey ? sections.get(keyFeaturesKey) : undefined);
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
    howPara && !looksLikeCliOrNoise(howPara)
      ? howPara
      : `Execution moves through ${flowStages.length} inspected stage(s): ${flowStages.map((s) => s.title).join(" -> ")}.`;

  // "Start reading here" curated student/dev path
  const startReadingHere: ProjectReadingStep[] = [];
  const usedPaths = new Set<string>();
  const addStep = (path: string | undefined, label: string, reason: string) => {
    if (!path || usedPaths.has(path)) return;
    usedPaths.add(path);
    startReadingHere.push({ path, label, reason });
  };

  addStep(
    input.entryPoints[0] ?? uiFiles[0],
    "Entrypoint",
    "Where execution starts when the app or module loads.",
  );
  addStep(
    apiFiles.find((p) => p !== input.entryPoints[0]),
    "Route / Handler",
    "Translates incoming requests into core domain actions.",
  );
  addStep(serviceFiles[0], "Core Logic", "Contains reusable business rules and calculations.");
  addStep(testFiles[0], "Verification", "Shows concrete input/output expectations in tests.");

  const citations = [
    ...(input.readmeText ? ["README.md"] : []),
    ...input.manifests.slice(0, 2).map((m) => m.path),
    ...input.entryPoints.slice(0, 2),
    ...input.apiRoutes.slice(0, 2).map((r) => `${r.file}:L${r.line}`),
  ].slice(0, 6);

  return {
    whatIsIt,
    problemStatement,
    solution,
    howItWorks,
    keyFeatures,
    techStack,
    flowStages,
    startReadingHere,
    citations,
  };
}
