import "server-only";
import { parseAliases, parseImports } from "./parser";
import { resolveLocalImport, EMPTY_ALIASES, isSourcePath } from "./paths";
import type { ImpactSnapshot, ImpactNode } from "./types";

export function buildGraph(
  snapshot: Omit<ImpactSnapshot, "nodes" | "edges" | "configuration">,
  sources: Record<string, string>,
  configText?: string,
): ImpactSnapshot {
  const aliases =
    configText === undefined ? { config: EMPTY_ALIASES, warnings: [] } : parseAliases(configText);
  const allSourceFiles = new Set(
    snapshot.files.filter((file) => isSourcePath(file.path)).map((file) => file.path),
  );
  const nodes: ImpactNode[] = snapshot.files
    .filter((file) => isSourcePath(file.path))
    .map((file) => {
      if (sources[file.path] === undefined) return { ...file, imports: [], diagnostics: [] };
      try {
        const parsed = parseImports(file.path, sources[file.path]!);
        return {
          ...file,
          status: "parsed",
          reason: parsed.diagnostics.length
            ? "Parsed with diagnostics; relationships may be incomplete."
            : "AST parsed from pinned source blob.",
          diagnostics: parsed.diagnostics,
          imports: parsed.references.map((reference) => ({
            ...reference,
            ...(reference.specifier === "<nonliteral>"
              ? {
                  target: null,
                  reason: "Computed import/require target cannot be resolved statically.",
                }
              : resolveLocalImport(file.path, reference.specifier, allSourceFiles, aliases.config)),
          })),
        };
      } catch {
        return {
          ...file,
          status: "unavailable",
          reason: "Parser could not analyze this source within its supported limits.",
          imports: [],
          diagnostics: ["Source parsing failed."],
        };
      }
    });
  const edges = nodes.flatMap((node) =>
    node.imports.flatMap((item) =>
      item.target
        ? [
            {
              from: node.path,
              to: item.target,
              specifier: item.specifier,
              line: item.line,
              kind: item.kind,
              typeOnly: item.typeOnly,
            },
          ]
        : [],
    ),
  );
  const parsedFiles = nodes.filter((node) => node.status === "parsed").length;
  return {
    ...snapshot,
    nodes,
    edges,
    configuration: aliases.warnings,
    files: snapshot.files.map((file) => {
      const node = nodes.find((item) => item.path === file.path);
      return node ? { ...file, status: node.status, reason: node.reason } : file;
    }),
    coverage: {
      ...snapshot.coverage,
      parsedFiles,
      partial:
        snapshot.coverage.partial ||
        parsedFiles < snapshot.coverage.eligibleFiles ||
        nodes.some((node) => node.diagnostics.length > 0) ||
        aliases.warnings.length > 0,
    },
  };
}
