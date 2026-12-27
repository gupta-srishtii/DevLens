import { downloadText } from "../reports";
import type { RevivalReport } from "./types";

function clean(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}\[\]<>|#!]/g, "");
}

export function revivalMarkdownReport(report: RevivalReport): string {
  return [
    `# ${clean(report.repository)} — DevLens Repo Revival Report`,
    "",
    `- Branch: ${clean(report.branch)}`,
    `- Commit: ${report.commitSha}`,
    `- Assembled: ${report.analyzedAt}`,
    `- Overall Score: ${report.overallScore}/100`,
    ...(report.beforeAfter
      ? [
          `- Previous Baseline (${report.beforeAfter.previousSha.slice(0, 7)}): ${report.beforeAfter.previousScore}/100 (Delta: ${report.beforeAfter.scoreDelta >= 0 ? "+" : ""}${report.beforeAfter.scoreDelta})`,
        ]
      : []),
    "",
    "## Category Scores",
    "",
    ...report.categoryScores.map(
      (cat) =>
        `- **${cat.label}**: ${cat.score}/100 (${cat.findingCount} findings) — ${cat.methodology}`,
    ),
    "",
    "## Diagnostic Findings",
    "",
    ...(report.findings.length
      ? report.findings.map(
          (f) =>
            `### [${f.severity.toUpperCase()} · ${f.status}] ${clean(f.title)}\n- File: \`${clean(f.filePath)}${f.line ? `:${f.line}` : ""}\`\n- Evidence: ${clean(f.evidence)}\n- Impact: ${clean(f.impact)}\n- Fix: ${clean(f.recommendedFix)}\n- Confidence: ${f.confidence} (${clean(f.detectionMethod)})`,
        )
      : ["No issues detected within the inspected scope."]),
    "",
    `> ${report.scopeNote}`,
    "",
  ].join("\n\n");
}

export function downloadRevivalReport(report: RevivalReport, format: "md" | "json") {
  const body = format === "json" ? JSON.stringify(report, null, 2) : revivalMarkdownReport(report);
  downloadText(
    body,
    `devlens-revival-${report.repository.replace("/", "-")}.${format}`,
    format === "json" ? "application/json" : "text/markdown;charset=utf-8",
  );
}
