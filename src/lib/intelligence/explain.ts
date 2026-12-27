import { isTestPath } from "../impact/paths";
import type { ExtractedSymbol, FileIntelligence, FileRole } from "./types";

/** Infers file architectural role from normalized path and AST symbols. */
export function classifyFileRole(path: string, symbols: ExtractedSymbol[]): FileRole {
  const lower = path.toLowerCase();
  if (isTestPath(path)) return "test";
  if (/\.md$|^readme|^changelog|^contributing|^license/i.test(lower.split("/").pop() ?? ""))
    return "doc";
  if (/\.css$|\.scss$|\.sass$/i.test(lower)) return "style";
  if (
    /(?:^|\/)(?:package\.json|requirements\.txt|pyproject\.toml|cargo\.toml|go\.mod)$/i.test(lower)
  ) {
    return "manifest";
  }
  if (
    /(?:^|\/)app\/api\/.*\/route\.[jt]sx?$/i.test(lower) ||
    /(?:^|\/)pages\/api\//i.test(lower) ||
    /(?:^|\/)(?:routes?|controllers?|endpoints?)\//i.test(lower) ||
    symbols.some((s) => s.kind === "route")
  ) {
    return "api-route";
  }
  if (
    /(?:^|\/)app\/(?:.*\/)?page\.[jt]sx?$/i.test(lower) ||
    /(?:^|\/)app\/layout\.[jt]sx?$/i.test(lower)
  ) {
    return "page";
  }
  if (
    /(?:^|\/)(?:index|main|server|app)\.[cm]?[jt]sx?$/i.test(lower) ||
    /(?:^|\/)(?:main|app|wsgi|asgi)\.py$/i.test(lower)
  ) {
    return "entrypoint";
  }
  if (/(?:^|\/)hooks?\//i.test(lower) || symbols.some((s) => s.kind === "hook")) {
    return "hook";
  }
  if (/(?:^|\/)components?\//i.test(lower) || symbols.some((s) => s.kind === "component")) {
    return "component";
  }
  if (/(?:^|\/)(?:models?|schema|entities|prisma)\//i.test(lower)) {
    return "model";
  }
  if (/(?:^|\/)(?:services?|client|github|auth|guardian|revival)\//i.test(lower)) {
    return "service";
  }
  if (
    /(?:^|\/)[\w.-]+\.config\.[cm]?[jt]s$/i.test(lower) ||
    /(?:^|\/)(?:tsconfig|jsconfig|vercel)\.json$/i.test(lower) ||
    lower.startsWith(".github/")
  ) {
    return "config";
  }
  if (/(?:^|\/)(?:lib|utils|helpers|core|shared)\//i.test(lower)) {
    return "lib";
  }
  return "other";
}

const ROLE_SUMMARIES: Record<FileRole, string> = {
  entrypoint: "Application entry point that boots or wires core modules.",
  page: "Next.js route page or layout defining a user-facing screen.",
  "api-route": "Server API route handler processing HTTP requests.",
  component: "Reusable UI component rendering interface elements.",
  hook: "React hook encapsulating stateful client behavior.",
  service: "Domain or integration module coordinating external/internal operations.",
  lib: "Shared utility or core logic library imported by other modules.",
  model: "Data schema, entity, or database model definition.",
  config: "Project or toolchain configuration file.",
  test: "Automated test suite verifying expected module behavior.",
  style: "Stylesheet controlling layout and theme presentation.",
  doc: "Project documentation file.",
  manifest: "Dependency manifest declaring packages and scripts.",
  other: "Repository source or supporting file.",
};

/** Generates evidence-backed beginner + technical explanations for an analyzed or unanalyzed file. */
export function buildFileExplanations(input: {
  path: string;
  language: string;
  role: FileRole;
  status: FileIntelligence["status"];
  reason: string;
  symbols: ExtractedSymbol[];
  imports: FileIntelligence["imports"];
  importedBy: string[];
  relatedTests: string[];
  linesOfCode?: number;
}): { purpose: string; simpleExplanation: string; technicalExplanation: string } {
  const purpose = ROLE_SUMMARIES[input.role];

  if (input.status !== "analyzed") {
    return {
      purpose,
      simpleExplanation: `This ${input.language} file was listed in the repository tree but was not deeply parsed (${input.reason}). You can still view its location in the project structure.`,
      technicalExplanation: `Status: ${input.status}. Reason: ${input.reason}. No AST symbol or import claims are inferred without reading the blob.`,
    };
  }

  const exportedNames = input.symbols.filter((s) => s.exported).map((s) => s.name);
  const localImports = input.imports.filter((i) => i.target).map((i) => i.target!);
  const pkgImports = input.imports.filter((i) => !i.target && !i.specifier.startsWith("."));

  const simpleParts: string[] = [purpose];
  if (exportedNames.length) {
    simpleParts.push(
      `It exposes ${exportedNames.slice(0, 5).join(", ")}${exportedNames.length > 5 ? ` and ${exportedNames.length - 5} more` : ""} for other files to use.`,
    );
  } else if (input.symbols.length) {
    simpleParts.push(
      `It defines internal helpers such as ${input.symbols
        .slice(0, 4)
        .map((s) => s.name)
        .join(", ")}.`,
    );
  }
  if (input.importedBy.length) {
    simpleParts.push(
      `${input.importedBy.length} analyzed file${input.importedBy.length === 1 ? "" : "s"} depend on it directly.`,
    );
  }
  if (input.relatedTests.length) {
    simpleParts.push(
      `Covered by related test file(s): ${input.relatedTests.slice(0, 3).join(", ")}.`,
    );
  }

  const symbolSummary = input.symbols.length
    ? input.symbols
        .slice(0, 8)
        .map((s) => `${s.kind} ${s.name} (L${s.line}${s.endLine > s.line ? `–L${s.endLine}` : ""})`)
        .join(", ")
    : "No top-level functions, classes, or types extracted";

  const technicalParts = [
    `${input.language} (${input.linesOfCode ?? "?"} lines) · Role: ${input.role}.`,
    `Symbols: ${symbolSummary}.`,
    `Imports: ${localImports.length} resolved local module(s), ${pkgImports.length} external/unresolved specifier(s).`,
    `Reverse dependents in analyzed scope: ${input.importedBy.length}.`,
  ];

  return {
    purpose,
    simpleExplanation: simpleParts.join(" "),
    technicalExplanation: technicalParts.join(" "),
  };
}
