import type { ImpactSelection, ImpactSnapshot } from "./types";
import { downloadText } from "../reports";

const clean = (value: string) =>
  value.replace(/[\r\n`<>|]/g, " ").replace(/([\[\]*_#!\\])/g, "\\$1");
export function impactReport(snapshot: ImpactSnapshot, selection: ImpactSelection) {
  return [
    `# DevLens Change Impact Evidence — ${clean(snapshot.repository)}`,
    "",
    `Mode: ${snapshot.mode === "demo" ? "LABELED FIXTURE DEMO — not live data" : "Live GitHub source snapshot"}`,
    `Commit: ${snapshot.commitSha}`,
    `Assembled: ${snapshot.fetchedAt}`,
    `Branch/context: ${clean(snapshot.branch)}`,
    "",
    "This is bounded static import evidence, not a prediction of breakage, test failures, runtime reachability or security risk.",
    "",
    "## Selected / changed roots",
    "",
    ...selection.roots.map((path) => `- ${clean(path)}`),
    "",
    "## Inferred candidate affected files",
    "",
    ...selection.affected.map(
      (file) =>
        `- ${clean(file.path)} (${file.category}, ${file.depth} hops). Change-to-dependent path: ${file.chain.map(clean).join(" → ")}. Each next file imports/re-exports the previous file; this is a file-level relationship.`,
    ),
    "",
    "## Candidate tests",
    "",
    ...(selection.candidateTests.length
      ? selection.candidateTests.map(
          (test) => `- ${clean(test.path)} [${test.basis}]: ${clean(test.reason)}`,
        )
      : [
          "No candidate tests found in the analyzed coverage. This does not mean no tests are affected.",
        ]),
    "",
    "## Import evidence",
    "",
    ...snapshot.nodes
      .filter(
        (node) =>
          selection.roots.includes(node.path) ||
          selection.affected.some((file) => file.path === node.path),
      )
      .flatMap((node) =>
        node.imports.map(
          (item) =>
            `- ${clean(node.path)}:${item.line} ${item.kind}${item.typeOnly ? " (type-only)" : ""} ${clean(item.specifier)} → ${item.target ? clean(item.target) : "UNRESOLVED"}. ${clean(item.reason)}`,
        ),
      ),
    "",
    "## Unresolved imports across analyzed files",
    "",
    ...snapshot.nodes.flatMap((node) =>
      node.imports
        .filter((item) => !item.target)
        .map(
          (item) =>
            `- ${clean(node.path)}:${item.line} ${clean(item.specifier)}: ${clean(item.reason)}`,
        ),
    ),
    "",
    "## Coverage and limits",
    "",
    `- Parsed ${snapshot.coverage.parsedFiles} / ${snapshot.coverage.eligibleFiles} eligible JS/TS sources; ${snapshot.coverage.listedFiles} / ${snapshot.coverage.treeFiles} returned tree files listed.`,
    `- Source bytes fetched: ${snapshot.coverage.fetchedBytes}. Partial: ${snapshot.coverage.partial}. Tree truncated: ${snapshot.coverage.treeTruncated}.`,
    `- Limits: ${JSON.stringify(snapshot.limits)}. Dependent traversal depth-limited: ${selection.depthLimited}.`,
    ...snapshot.warnings.map((warning) => `- ${clean(warning)}`),
    ...snapshot.configuration.map((warning) => `- ${clean(warning)}`),
    "",
    "## Excluded / unavailable source files",
    "",
    ...snapshot.files
      .filter((file) => file.status !== "parsed")
      .map((file) => `- ${clean(file.path)} [${file.status}]: ${clean(file.reason)}`),
    "",
    ...(snapshot.pullRequest
      ? [
          "## Pull request changed files",
          "",
          `PR: ${snapshot.pullRequest.url}`,
          `Base: ${snapshot.pullRequest.baseSha}`,
          `Head: ${snapshot.pullRequest.headSha}`,
          `Returned ${snapshot.pullRequest.files.length} / ${snapshot.pullRequest.changedFilesTotal} changed files. Capped: ${snapshot.pullRequest.capped}.`,
          snapshot.pullRequest.note,
          "",
          ...snapshot.pullRequest.files.map(
            (file) =>
              `- CHANGED: ${clean(file.path)} [${clean(file.status)}]${file.previousPath ? `; previous path ${clean(file.previousPath)}` : ""}`,
          ),
          "",
        ]
      : []),
    "## Methodology",
    "",
    "JS/TS static imports, re-exports, literal require/import calls and import types are AST-parsed. Resolution supports local modules, common extension substitution, directory indexes and root tsconfig/jsconfig baseUrl/paths. Package exports, framework conventions, assets, nested/inherited config, reflection and computed imports are not comprehensively resolved. require shadowing is not scope-analyzed. Type-only edges are labeled and do not imply runtime effects. Cycles are traversed once. No repository code is executed.",
    "",
  ].join("\n");
}
export function downloadImpact(
  snapshot: ImpactSnapshot,
  selection: ImpactSelection,
  format: "md" | "json",
) {
  const text =
    format === "md"
      ? impactReport(snapshot, selection)
      : JSON.stringify(
          {
            snapshot,
            selection,
            disclaimer:
              "Static evidence only; no breaking-change prediction. Demo mode is a labeled fixture.",
          },
          null,
          2,
        );
  downloadText(
    text,
    `devlens-impact-${snapshot.mode === "demo" ? "demo" : snapshot.repository.replace("/", "-")}.${format}`,
    format === "md" ? "text/markdown;charset=utf-8" : "application/json",
  );
}
