import type { GuardianFindingRecord } from "../storage/store";
import { parseTypeScriptSource } from "../intelligence/languages";
import { isSupportedAstPath, isManifestPath } from "../intelligence/languages";
import { resolveLocalImport } from "../impact/paths";

const SECRET_CHECKS: { label: string; regex: RegExp }[] = [
  { label: "GitHub token", regex: /\b(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}\b/ },
  { label: "GitHub fine-grained PAT", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { label: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "Private key material", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
];

/**
 * Runs bounded, safe static checks on changed files for Push Guardian events.
 * Never executes repository code or automatically modifies commits/PRs.
 */
export function scanChangedFiles(input: {
  changedFiles: { path: string; status: string; content?: string }[];
  repoFiles?: Set<string>;
}): {
  conclusion: "success" | "action_required" | "neutral";
  summary: string;
  findings: GuardianFindingRecord[];
} {
  const findings: GuardianFindingRecord[] = [];
  const changedSet = new Set(input.changedFiles.map((f) => f.path));

  // Manifest changed without lockfile update
  const manifestChanged = input.changedFiles.some((f) => f.path === "package.json");
  const lockfileChanged = input.changedFiles.some((f) =>
    /(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/.test(f.path),
  );
  if (manifestChanged && !lockfileChanged) {
    findings.push({
      severity: "medium",
      status: "warning",
      category: "dependencies",
      filePath: "package.json",
      evidence: "package.json changed without a matching lockfile update in the same push/PR.",
      explanation: "Dependency changes without lockfile updates can cause install drift in CI.",
      recommendedFix: "Run your package manager install locally and commit the updated lockfile.",
    });
  }

  for (const file of input.changedFiles) {
    if (file.status === "removed" || file.content === undefined) continue;
    const lines = file.content.split(/\r?\n/);

    // 1. Exposed secret detection
    lines.forEach((lineText, idx) => {
      for (const check of SECRET_CHECKS) {
        if (check.regex.test(lineText)) {
          findings.push({
            severity: "critical",
            status: "confirmed",
            category: "security",
            filePath: file.path,
            line: idx + 1,
            evidence: `${file.path}:${idx + 1} matches ${check.label} pattern (redacted).`,
            explanation: "A literal credential pattern was introduced in this change.",
            recommendedFix:
              "Remove the secret, rotate/revoke it immediately, and use environment secrets.",
          });
        }
      }
    });

    // 2. Risky workflow / config changes
    if (file.path.startsWith(".github/workflows/")) {
      if (file.content.includes("pull_request_target")) {
        findings.push({
          severity: "high",
          status: "potential",
          category: "security",
          filePath: file.path,
          evidence: "Workflow uses pull_request_target trigger.",
          explanation:
            "pull_request_target executes with write permissions and secrets access when checking out PR head.",
          recommendedFix:
            "Verify untrusted PR code is never checked out and executed under pull_request_target.",
        });
      }
      if (/curl\s+[^\n|]+\|\s*(?:sh|bash)/i.test(file.content)) {
        findings.push({
          severity: "high",
          status: "warning",
          category: "configuration",
          filePath: file.path,
          evidence: "Workflow pipes remote curl output directly to sh/bash.",
          explanation: "Unverified remote script execution introduces supply-chain risk.",
          recommendedFix:
            "Pin action SHAs or verify checksums before executing downloaded scripts.",
        });
      }
    }

    if (file.path === "tsconfig.json" && /"strict"\s*:\s*false/.test(file.content)) {
      findings.push({
        severity: "medium",
        status: "warning",
        category: "configuration",
        filePath: file.path,
        evidence: '"strict": false detected in tsconfig.json.',
        explanation: "Disabling TypeScript strict mode suppresses null/type safety checks.",
        recommendedFix: "Keep strict: true enabled across the codebase.",
      });
    }

    if (isManifestPath(file.path) && file.path === "package.json") {
      try {
        JSON.parse(file.content);
      } catch {
        findings.push({
          severity: "critical",
          status: "confirmed",
          category: "dependencies",
          filePath: file.path,
          evidence: "Malformed JSON in package.json.",
          explanation: "Syntax errors in package.json break dependency installation and builds.",
          recommendedFix: "Repair the JSON syntax in package.json.",
        });
      }
    }

    // 3. Broken local imports in TS/JS files (when repoFiles tree is available)
    if (isSupportedAstPath(file.path) && !file.path.endsWith(".py") && input.repoFiles) {
      const parsed = parseTypeScriptSource(file.path, file.content);
      for (const diag of parsed.diagnostics.slice(0, 3)) {
        findings.push({
          severity: "high",
          status: "confirmed",
          category: "code-quality",
          filePath: file.path,
          evidence: diag,
          explanation: "TypeScript AST parser reported a syntax error in the changed file.",
          recommendedFix: "Fix the syntax error before merging.",
        });
      }
      const combinedFiles = new Set([...input.repoFiles, ...changedSet]);
      for (const ref of parsed.references) {
        if (!ref.specifier.startsWith(".")) continue;
        const resolved = resolveLocalImport(file.path, ref.specifier, combinedFiles);
        if (!resolved.target) {
          findings.push({
            severity: "high",
            status: "confirmed",
            category: "imports",
            filePath: file.path,
            line: ref.line,
            evidence: `${file.path}:${ref.line} imports "${ref.specifier}" which was not found in the repository tree.`,
            explanation: "This relative import points to a missing or renamed module.",
            recommendedFix: `Check the path "${ref.specifier}" relative to ${file.path}.`,
          });
        }
      }
    }
  }

  const hasCriticalOrConfirmed = findings.some(
    (f) => f.severity === "critical" || (f.status === "confirmed" && f.severity === "high"),
  );
  const conclusion = hasCriticalOrConfirmed
    ? "action_required"
    : findings.length
      ? "neutral"
      : "success";
  const summary = findings.length
    ? `DevLens Push Guardian detected ${findings.length} finding(s) across ${input.changedFiles.length} changed file(s).`
    : `No confirmed errors or warnings across ${input.changedFiles.length} inspected changed file(s).`;

  return { conclusion, summary, findings };
}
