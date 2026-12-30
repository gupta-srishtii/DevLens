import type {
  DetectedRoute,
  FileIntelligence,
  ManifestInfo,
  ProjectFlowStage,
  ProjectSummary,
  TechBadge,
} from "./types";

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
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
    .filter((b) => b.length > 25 && !/^https?:\/\//i.test(b) && !/^\[!\[/.test(b));
  return blocks[0]?.slice(0, 320) ?? "";
}

function extractBullets(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*+]\s+/.test(line))
    .map((line) => stripMarkdown(line.replace(/^[-*+]\s+/, "")))
    .filter((item) => item.length > 8 && item.length < 180)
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

  const whatParts: string[] = [];
  if (input.description) whatParts.push(input.description.trim().replace(/\.$/, "") + ".");
  if (
    introPara &&
    (!input.description ||
      !introPara.toLowerCase().includes(input.description.toLowerCase().slice(0, 24)))
  ) {
    whatParts.push(introPara);
  }
  if (!whatParts.length) {
    whatParts.push(
      `${repoShort} is a ${primaryLang ?? "software"} repository${frameworkNames.length ? ` built with ${frameworkNames.slice(0, 3).join(", ")}` : ""}.`,
    );
  }
  const whatIsIt = whatParts.join(" ").slice(0, 420);

  // Problem Statement derived from README Motivation/Problem/Why sections or observed project purpose
  const problemKey = [...sections.keys()].find((k) =>
    /(?:problem|why|motivation|background|challenge)/i.test(k),
  );
  const problemPara = problemKey ? firstMeaningfulParagraph(sections.get(problemKey)) : "";
  const problemStatement =
    problemPara ||
    (input.apiRoutes.length
      ? `Applications and clients need reliable, structured ${input.apiRoutes.length} HTTP endpoint(s) and domain logic without duplicating setup across modules.`
      : frameworkNames.some((n) => /react|next|vue/i.test(n))
        ? `Developers and users need an interactive interface and organized client/server module structure for ${repoShort}.`
        : `Manual workflows and scattered logic make ${primaryLang ?? "this domain"} tasks harder to reuse and verify without a dedicated module or tool.`);

  // Solution derived from inspected architecture & README solution/how-it-works
  const solutionKey = [...sections.keys()].find((k) =>
    /(?:solution|how it works|architecture|approach|what it does)/i.test(k),
  );
  const solutionPara = solutionKey ? firstMeaningfulParagraph(sections.get(solutionKey)) : "";
  const analyzedCount = input.files.filter((f) => f.status === "analyzed").length;
  const solution =
    solutionPara ||
    `${repoShort} organizes its implementation across ${analyzedCount} inspected ${primaryLang ?? "source"} module(s)${input.entryPoints.length ? ` anchored at ${input.entryPoints[0]}` : ""}${input.apiRoutes.length ? `, exposing ${input.apiRoutes.length} API route(s)` : ""}${input.databaseSignals.length ? ` with ${input.databaseSignals[0]}` : ""}.`;

  // Key features from README or observed codebase evidence
  const featureKey = [...sections.keys()].find((k) =>
    /(?:feature|capability|capabilities|highlights|what it does|usage)/i.test(k),
  );
  let keyFeatures = extractBullets(featureKey ? sections.get(featureKey) : undefined);
  if (!keyFeatures.length) {
    const derived: string[] = [];
    if (input.entryPoints.length) {
      derived.push(`Boots through ${input.entryPoints.slice(0, 2).join(", ")}`);
    }
    if (input.apiRoutes.length) {
      derived.push(
        `Provides ${input.apiRoutes.length} HTTP route(s) such as ${input.apiRoutes
          .slice(0, 2)
          .map((r) => `${r.method} ${r.path}`)
          .join(", ")}`,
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
        `Includes ${input.files.filter((f) => f.role === "test").length} automated test file(s)`,
      );
    }
    const scripts = Object.keys(input.manifests[0]?.scripts ?? {});
    if (scripts.length) {
      derived.push(`Exposes project scripts: ${scripts.slice(0, 4).join(", ")}`);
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
    title: "1. User / Caller Input",
    subtitle: input.apiRoutes.length ? "HTTP Request or UI Action" : "CLI / Module Invocation",
    layer: "frontend",
    files: uiFiles.length ? uiFiles.slice(0, 3) : input.entryPoints.slice(0, 2),
    summary: "Entry interaction triggers a page component, CLI entry, or HTTP request.",
  });

  if (uiFiles.length) {
    flowStages.push({
      id: "stage-ui",
      title: "2. Frontend UI Layer",
      subtitle: `${uiFiles.length} UI / Component file(s)`,
      layer: "frontend",
      files: uiFiles.slice(0, 5),
      summary: "Renders views, validates user inputs, and invokes handlers or APIs.",
    });
  }

  if (apiFiles.length || input.apiRoutes.length) {
    flowStages.push({
      id: "stage-api",
      title: `${flowStages.length + 1}. API & Entry Layer`,
      subtitle: input.apiRoutes.length
        ? `${input.apiRoutes.length} route(s) detected`
        : `${apiFiles.length} entry module(s)`,
      layer: "api",
      files: apiFiles.slice(0, 5),
      summary: input.apiRoutes.length
        ? `Routes requests across ${input.apiRoutes
            .slice(0, 3)
            .map((r) => `${r.method} ${r.path}`)
            .join(", ")}.`
        : "Coordinates startup configuration and routes work into core modules.",
    });
  }

  if (serviceFiles.length) {
    flowStages.push({
      id: "stage-services",
      title: `${flowStages.length + 1}. Core Logic & Services`,
      subtitle: `${serviceFiles.length} service / lib file(s)`,
      layer: "services",
      files: serviceFiles.slice(0, 5),
      summary: "Executes core domain calculations, validations, and external integrations.",
    });
  }

  if (dataFiles.length || input.databaseSignals.length) {
    flowStages.push({
      id: "stage-data",
      title: `${flowStages.length + 1}. Data, Config & Storage`,
      subtitle: input.databaseSignals[0] ?? `${dataFiles.length} manifest/config file(s)`,
      layer: "data",
      files: dataFiles.slice(0, 5),
      summary: input.databaseSignals.length
        ? `Persistence & configuration backed by ${input.databaseSignals.join(", ")}.`
        : "Project manifests, environment settings, and toolchain definitions.",
    });
  }

  if (testFiles.length || input.authSignals.length) {
    flowStages.push({
      id: "stage-external",
      title: `${flowStages.length + 1}. Verification & Auth`,
      subtitle: `${testFiles.length} test(s)${input.authSignals.length ? " · Auth present" : ""}`,
      layer: "external",
      files: testFiles.slice(0, 4),
      summary: "Verifies behavior with automated tests and enforces boundary guards.",
    });
  }

  return {
    whatIsIt,
    problemStatement,
    solution,
    keyFeatures,
    techStack,
    flowStages,
  };
}
