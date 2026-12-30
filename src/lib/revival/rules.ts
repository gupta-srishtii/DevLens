import type { IntelligenceSnapshot } from "../intelligence/types";
import type {
  CategoryScore,
  DiagnosticCategory,
  FindingSeverity,
  RevivalFinding,
  RevivalReport,
} from "./types";

const NODE_BUILTINS = new Set([
  "assert",
  "buffer",
  "child_process",
  "cluster",
  "crypto",
  "dgram",
  "dns",
  "events",
  "fs",
  "http",
  "https",
  "module",
  "net",
  "os",
  "path",
  "perf_hooks",
  "process",
  "querystring",
  "readline",
  "stream",
  "string_decoder",
  "timers",
  "tls",
  "tty",
  "url",
  "util",
  "v8",
  "vm",
  "worker_threads",
  "zlib",
]);

// Known vulnerable package versions (deterministic local check — never invents CVEs)
const KNOWN_ADVISORIES: Record<
  string,
  { below: string; advisory: string; severity: FindingSeverity }
> = {
  lodash: {
    below: "4.17.21",
    advisory: "Prototype pollution in lodash < 4.17.21 (CVE-2021-23337).",
    severity: "high",
  },
  minimist: {
    below: "1.2.6",
    advisory: "Prototype pollution in minimist < 1.2.6 (CVE-2021-44906).",
    severity: "high",
  },
  axios: {
    below: "1.6.0",
    advisory: "CSRF / SSRF issues in older axios 0.x/1.5.x releases.",
    severity: "medium",
  },
  "node-fetch": {
    below: "2.6.7",
    advisory: "Header exposure on redirect in node-fetch < 2.6.7.",
    severity: "medium",
  },
};

const SECRET_PATTERNS: { name: string; regex: RegExp; severity: FindingSeverity }[] = [
  { name: "GitHub classic token", regex: /\bghp_[A-Za-z0-9]{20,}\b/, severity: "critical" },
  {
    name: "GitHub fine-grained token",
    regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
    severity: "critical",
  },
  { name: "AWS access key ID", regex: /\bAKIA[0-9A-Z]{16}\b/, severity: "critical" },
  {
    name: "Private key block",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    severity: "critical",
  },
];

function extractPackageRoot(specifier: string): string {
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split("/")[0] ?? specifier;
}

function semverLowerThan(range: string, minimum: string): boolean {
  const clean = range.replace(/^[^\d]*/, "").split("-")[0] ?? "";
  const a = clean.split(".").map((n) => Number(n));
  const b = minimum.split(".").map((n) => Number(n));
  if (a.length < 2 || a.some((n) => !Number.isFinite(n))) return false;
  for (let i = 0; i < 3; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av < bv) return true;
    if (av > bv) return false;
  }
  return false;
}

const PENALTIES: Record<FindingSeverity, number> = {
  critical: 30,
  high: 20,
  medium: 12,
  low: 5,
  info: 0,
};

const CATEGORY_META: { category: DiagnosticCategory; label: string; methodology: string }[] = [
  {
    category: "imports",
    label: "Import Integrity",
    methodology:
      "Starts at 100; deducts 20 pts per confirmed broken local import and 5 pts per dynamic/unresolvable edge.",
  },
  {
    category: "dependencies",
    label: "Dependency Hygiene",
    methodology:
      "Starts at 100; deducts points for malformed manifests, undeclared packages, missing lockfiles, wildcard pins, and known advisories.",
  },
  {
    category: "tests",
    label: "Test Readiness",
    methodology:
      "Starts at 100; checks presence of test suites and test coverage links to core/API modules.",
  },
  {
    category: "documentation",
    label: "Documentation",
    methodology:
      "Starts at 100; checks README presence, installation/usage guidance, and environment example documentation.",
  },
  {
    category: "configuration",
    label: "Configuration & CI",
    methodology:
      "Starts at 100; checks TypeScript/project config health, .gitignore, and CI workflow presence.",
  },
  {
    category: "code-quality",
    label: "Maintainability",
    methodology:
      "Starts at 100; flags oversized source files, unreferenced local modules, and syntax diagnostics.",
  },
  {
    category: "security",
    label: "Secret & Risk Hygiene",
    methodology:
      "Starts at 100; scans bounded source blobs for hardcoded secret patterns and risky CI/config settings.",
  },
];

/** Runs deterministic, evidence-backed Repo Revival diagnostics on an IntelligenceSnapshot + raw sources. */
export function runRepoRevival(
  snapshot: IntelligenceSnapshot,
  sources: Record<string, string> = {},
  previousSnapshot?: {
    commitSha: string;
    analyzedAt: string;
    overallScore: number;
  } | null,
): RevivalReport {
  const findings: RevivalFinding[] = [];
  const allPaths = snapshot.files.map((f) => f.path);
  const rootManifest =
    snapshot.manifests.find((m) => m.path === "package.json") ?? snapshot.manifests[0];
  const declaredDeps = new Set([
    ...Object.keys(rootManifest?.dependencies ?? {}),
    ...Object.keys(rootManifest?.devDependencies ?? {}),
  ]);

  // 1. Broken / unresolved local imports & syntax diagnostics
  for (const file of snapshot.files) {
    if (file.status !== "analyzed") continue;

    for (const diag of file.diagnostics) {
      findings.push({
        id: `diag-${file.path}-${findings.length}`,
        severity: "high",
        status: "confirmed",
        category: "code-quality",
        title: "Syntax diagnostic in source file",
        filePath: file.path,
        evidence: diag,
        explanation: "The TypeScript compiler reported a syntactic issue while parsing this file.",
        impact: "May prevent builds, typechecking, or full AST dependency extraction.",
        recommendedFix: "Open the file and resolve the reported syntax diagnostic.",
        confidence: "high",
        detectionMethod: "TypeScript AST syntactic diagnostics",
      });
    }

    for (const imp of file.imports) {
      if (imp.target) continue;
      if (imp.specifier.startsWith(".")) {
        findings.push({
          id: `broken-import-${file.path}-${imp.line}`,
          severity: "high",
          status: "confirmed",
          category: "imports",
          title: `Unresolved local import "${imp.specifier}"`,
          filePath: file.path,
          line: imp.line,
          evidence: `Line ${imp.line}: ${imp.kind} "${imp.specifier}"`,
          explanation:
            "This relative import could not be matched to any file in the commit-pinned repository tree.",
          impact: "Broken relative imports usually cause module-not-found build or runtime errors.",
          recommendedFix: `Verify whether "${imp.specifier}" was renamed, deleted, or requires a matching index/extension.`,
          suggestedPatch: `// Check target path relative to ${file.path}\n- import ... from '${imp.specifier}';\n+ import ... from './valid-module';`,
          confidence: snapshot.coverage.treeTruncated ? "medium" : "high",
          detectionMethod: "Commit-pinned tree & AST import resolution",
        });
      } else if (imp.specifier === "<nonliteral>") {
        findings.push({
          id: `dynamic-import-${file.path}-${imp.line}`,
          severity: "low",
          status: "warning",
          category: "imports",
          title: "Dynamic / non-literal module specifier",
          filePath: file.path,
          line: imp.line,
          evidence: `Line ${imp.line}: ${imp.kind} with computed expression`,
          explanation:
            "The import target is computed at runtime rather than a static string literal.",
          impact: "Static analysis and bundlers cannot verify which files will be loaded.",
          recommendedFix:
            "If possible, replace dynamic module paths with an explicit static lookup map.",
          confidence: "high",
          detectionMethod: "AST CallExpression inspection",
        });
      } else if (rootManifest?.ecosystem === "node") {
        const pkg = extractPackageRoot(imp.specifier);
        const cleanPkg = pkg.replace(/^node:/, "");
        const isAlias =
          imp.specifier.startsWith("@/") ||
          imp.specifier.startsWith("~/") ||
          imp.specifier.startsWith("#");
        if (
          !isAlias &&
          !NODE_BUILTINS.has(cleanPkg) &&
          !declaredDeps.has(pkg) &&
          declaredDeps.size > 0
        ) {
          findings.push({
            id: `missing-dep-${file.path}-${imp.line}-${pkg}`,
            severity: "high",
            status: "potential",
            category: "dependencies",
            title: `Package "${pkg}" imported without root manifest entry`,
            filePath: file.path,
            line: imp.line,
            evidence: `${file.path}:${imp.line} imports "${imp.specifier}", not listed in ${rootManifest.path}.`,
            explanation: `The file imports external package "${pkg}", which was not found in root ${rootManifest.path}. (It could live in a workspace sub-package.)`,
            impact: "Missing dependencies fail clean installs (`npm ci`) or production builds.",
            recommendedFix: `Verify if "${pkg}" belongs in ${rootManifest.path} and add it if needed.`,
            suggestedPatch: `npm install ${pkg}`,
            confidence: "medium",
            detectionMethod: "AST package specifier cross-check vs manifest",
          });
        }
      }
    }

    // Large or unreferenced source files
    if ((file.linesOfCode ?? 0) > 450 || file.size > 50_000) {
      findings.push({
        id: `large-file-${file.path}`,
        severity: "low",
        status: "suggestion",
        category: "code-quality",
        title: `Large source module (${file.linesOfCode ?? Math.round(file.size / 1024) + " KB"})`,
        filePath: file.path,
        evidence: `${file.path}: ${file.linesOfCode ?? "unknown"} lines, ${(file.size / 1024).toFixed(1)} KB`,
        explanation:
          "Large files often bundle multiple responsibilities and are harder to review and test.",
        impact: "Increases cognitive load and merge conflict likelihood.",
        recommendedFix:
          "Consider splitting cohesive helpers or sub-components into dedicated modules.",
        confidence: "high",
        detectionMethod: "Blob size & line count threshold",
      });
    }

    if (
      file.importedBy.length === 0 &&
      !["entrypoint", "page", "api-route", "test", "config", "manifest", "doc", "style"].includes(
        file.role,
      ) &&
      !snapshot.coverage.partial
    ) {
      findings.push({
        id: `unused-candidate-${file.path}`,
        severity: "info",
        status: "potential",
        category: "code-quality",
        title: "No incoming imports detected in analyzed graph",
        filePath: file.path,
        evidence: `0 files imported ${file.path} within the analyzed coverage.`,
        explanation:
          "No parsed module imported this file. It may be an unused module, dynamic entry, or script.",
        impact: "Dead code adds maintenance surface if no longer referenced.",
        recommendedFix: "Confirm whether this file is referenced externally or can be archived.",
        confidence: "medium",
        detectionMethod: "Reverse dependency graph in-degree check",
      });
    }
  }

  // 2. Manifest, lockfile, and known advisory checks
  for (const manifest of snapshot.manifests) {
    if (manifest.parseError) {
      findings.push({
        id: `bad-manifest-${manifest.path}`,
        severity: "critical",
        status: "confirmed",
        category: "dependencies",
        title: `Invalid manifest: ${manifest.path}`,
        filePath: manifest.path,
        evidence: manifest.parseError,
        explanation: "The dependency manifest could not be parsed cleanly.",
        impact: "Package managers and CI pipelines will fail to resolve dependencies.",
        recommendedFix: `Fix the syntax error inside ${manifest.path}.`,
        confidence: "high",
        detectionMethod: "Manifest JSON/syntax parser",
      });
    }

    const combined = { ...manifest.dependencies, ...manifest.devDependencies };
    for (const [pkg, version] of Object.entries(combined)) {
      if (version === "*" || version === "latest") {
        findings.push({
          id: `unpinned-${manifest.path}-${pkg}`,
          severity: "medium",
          status: "warning",
          category: "dependencies",
          title: `Unpinned dependency version "${pkg}": "${version}"`,
          filePath: manifest.path,
          evidence: `"${pkg}": "${version}" in ${manifest.path}`,
          explanation:
            "Wildcard or 'latest' versions allow unexpected breaking releases on fresh installs.",
          impact: "Reduces build reproducibility across environments.",
          recommendedFix: `Pin "${pkg}" to a concrete semver range (e.g. ^x.y.z).`,
          confidence: "high",
          detectionMethod: "Manifest version specifier audit",
        });
      }
      const advisory = KNOWN_ADVISORIES[pkg];
      if (advisory && semverLowerThan(version, advisory.below)) {
        findings.push({
          id: `advisory-${pkg}`,
          severity: advisory.severity,
          status: "potential",
          category: "dependencies",
          title: `Known advisory range for "${pkg}" (${version})`,
          filePath: manifest.path,
          evidence: `${pkg}@${version} is below ${advisory.below}: ${advisory.advisory}`,
          explanation:
            "Declared range falls below a patched release for a published vulnerability.",
          impact: "Transitive or direct usage may expose the application to known security flaws.",
          recommendedFix: `Upgrade ${pkg} to >= ${advisory.below} and verify lockfile.`,
          suggestedPatch: `npm install ${pkg}@latest`,
          confidence: "medium",
          detectionMethod: "Manifest semver comparison against built-in advisory table",
        });
      }
    }
  }

  if (snapshot.manifests.some((m) => m.ecosystem === "node") && snapshot.lockfiles.length === 0) {
    findings.push({
      id: "missing-lockfile",
      severity: "medium",
      status: "warning",
      category: "dependencies",
      title: "No lockfile detected alongside package.json",
      filePath: "package.json",
      evidence: "No package-lock.json, pnpm-lock.yaml, yarn.lock, or bun.lock found.",
      explanation:
        "Without a lockfile, different developers and CI runs may resolve different sub-dependency versions.",
      impact: "Increases risk of 'works on my machine' bugs and supply-chain drift.",
      recommendedFix:
        "Commit your package manager's lockfile (e.g., `npm install` -> `package-lock.json`).",
      confidence: "high",
      detectionMethod: "Tree lockfile presence check",
    });
  }

  // 3. Test coverage readiness
  if (snapshot.testFiles.length === 0) {
    findings.push({
      id: "no-tests",
      severity: "medium",
      status: "warning",
      category: "tests",
      title: "No automated test files detected",
      filePath: snapshot.entryPoints[0] ?? "tests/",
      evidence: `0 test files matched common patterns across ${snapshot.coverage.listedFiles} listed files.`,
      explanation:
        "No unit, integration, or end-to-end test files were found in the repository tree.",
      impact: "Changes and refactoring lack automated regression checks.",
      recommendedFix:
        "Add a minimal test runner (such as Vitest or pytest) covering core business logic.",
      confidence: snapshot.coverage.treeTruncated ? "medium" : "high",
      detectionMethod: "Repository tree test-path scan",
    });
  } else {
    const untestedRoutes = snapshot.files.filter(
      (f) =>
        f.status === "analyzed" &&
        (f.role === "api-route" || f.role === "service") &&
        f.relatedTests.length === 0,
    );
    for (const mod of untestedRoutes.slice(0, 5)) {
      findings.push({
        id: `untested-module-${mod.path}`,
        severity: "low",
        status: "suggestion",
        category: "tests",
        title: `No direct test link found for ${mod.role} "${mod.path}"`,
        filePath: mod.path,
        evidence: `0 analyzed tests import "${mod.path}" or match its basename.`,
        explanation: "Core routes and services benefit from direct unit or contract tests.",
        impact: "Regressions in this module may only surface manually.",
        recommendedFix: `Add a focused test file importing ${mod.path}.`,
        confidence: "medium",
        detectionMethod: "Reverse dependency & filename test linkage",
      });
    }
  }

  // 4. Documentation checks
  if (!snapshot.readmeSummary) {
    findings.push({
      id: "missing-readme",
      severity: "medium",
      status: "confirmed",
      category: "documentation",
      title: "No readable README found",
      filePath: "README.md",
      evidence: "GitHub did not return a README file for this repository.",
      explanation: "Contributors and newcomers lack a starting guide for setup and usage.",
      impact: "Slows onboarding and makes repository purpose unclear.",
      recommendedFix: "Add a README.md with Overview, Installation, Usage, and License sections.",
      suggestedPatch: `# ${snapshot.repository.split("/")[1] ?? "Project"}\n\n## Installation\n\n## Usage\n`,
      confidence: "high",
      detectionMethod: "GitHub README endpoint check",
    });
  } else {
    const headings = snapshot.readmeSummary.headings.join(" ").toLowerCase();
    if (!/install|setup|getting started|quick\s?start/.test(headings)) {
      findings.push({
        id: "readme-no-install",
        severity: "low",
        status: "suggestion",
        category: "documentation",
        title: "README lacks an Installation / Setup heading",
        filePath: snapshot.readmeSummary.path,
        evidence: `Detected headings: ${snapshot.readmeSummary.headings.join(", ") || "(none)"}`,
        explanation: "A clear setup section helps developers run the project quickly.",
        impact: "Minor onboarding friction.",
        recommendedFix: "Add a `## Installation` or `## Getting Started` section to README.",
        confidence: "medium",
        detectionMethod: "Markdown heading heuristic",
      });
    }
  }

  // 5. Configuration & CI checks
  if (!allPaths.some((p) => p.startsWith(".github/workflows/"))) {
    findings.push({
      id: "missing-ci",
      severity: "medium",
      status: "warning",
      category: "configuration",
      title: "No GitHub Actions workflows detected",
      filePath: ".github/workflows/ci.yml",
      evidence: "0 YAML files found under .github/workflows/.",
      explanation: "Automated CI checks ensure lint, types, and tests run on every PR.",
      impact: "Regressions can merge unnoticed without automated verification.",
      recommendedFix: "Add a CI workflow running lint, typecheck, and tests on pull requests.",
      suggestedPatch:
        "name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci && npm test\n",
      confidence: "high",
      detectionMethod: "Tree workflow directory check",
    });
  }
  if (!allPaths.some((p) => p === ".gitignore")) {
    findings.push({
      id: "missing-gitignore",
      severity: "low",
      status: "warning",
      category: "configuration",
      title: "Missing .gitignore at repository root",
      filePath: ".gitignore",
      evidence: "No .gitignore entry listed in root tree.",
      explanation:
        "Without .gitignore, dependencies, build artifacts, or .env files may be committed accidentally.",
      impact: "Risk of bloated commits or secret leaks.",
      recommendedFix:
        "Add a .gitignore excluding node_modules, .env*, dist, and build directories.",
      confidence: "high",
      detectionMethod: "Root file presence check",
    });
  }

  // 6. Secret & risky pattern scan across fetched text blobs
  for (const [filePath, content] of Object.entries(sources)) {
    const lines = content.split(/\r?\n/);
    lines.forEach((lineText, idx) => {
      for (const pat of SECRET_PATTERNS) {
        if (pat.regex.test(lineText)) {
          findings.push({
            id: `secret-${filePath}-${idx + 1}`,
            severity: pat.severity,
            status: "confirmed",
            category: "security",
            title: `Potential exposed secret (${pat.name})`,
            filePath,
            line: idx + 1,
            evidence: `${filePath}:${idx + 1} matched ${pat.name} pattern (value redacted).`,
            explanation: "A literal credential pattern appears in tracked source text.",
            impact: "Exposed tokens can grant unauthorized access to GitHub or cloud accounts.",
            recommendedFix:
              "Revoke the credential immediately, move secrets to environment variables, and purge from Git history.",
            confidence: "high",
            detectionMethod: "Regex credential pattern scan",
          });
        }
      }
    });
    if (content.includes("process.env.") && !allPaths.some((p) => p === ".env.example")) {
      // Check once per repo
      if (!findings.some((f) => f.id === "missing-env-example")) {
        findings.push({
          id: "missing-env-example",
          severity: "low",
          status: "suggestion",
          category: "documentation",
          title: "Environment variables referenced without .env.example",
          filePath,
          evidence: `${filePath} references process.env.*, and no .env.example was found.`,
          explanation: "Documenting required environment keys prevents configuration guesswork.",
          impact: "Developers may hit runtime startup failures without knowing required variables.",
          recommendedFix:
            "Add a `.env.example` listing variable names with empty or placeholder values.",
          confidence: "high",
          detectionMethod: "Static process.env reference scan",
        });
      }
    }
  }

  // 7. Tracked .env files committed in repository tree
  const committedEnv = allPaths.filter((p) => {
    const base = p.split("/").pop()?.toLowerCase() ?? "";
    return (
      base === ".env" ||
      (base.startsWith(".env.") &&
        !base.endsWith(".example") &&
        !base.endsWith(".sample") &&
        !base.endsWith(".template"))
    );
  });
  for (const envPath of committedEnv) {
    findings.push({
      id: `committed-env-${envPath}`,
      severity: "critical",
      status: "confirmed",
      category: "security",
      title: `Environment file "${envPath}" is tracked in Git`,
      filePath: envPath,
      evidence: `${envPath} appears directly in the commit-pinned Git tree.`,
      explanation:
        "Committed .env files often leak API secrets, database URLs, and session keys publicly.",
      impact:
        "Anyone cloning or viewing the repository can read credentials contained in this file.",
      recommendedFix:
        "Remove the file from Git tracking (git rm --cached), add .env* to .gitignore, rotate exposed keys, and keep only .env.example committed.",
      confidence: "high",
      detectionMethod: "Commit tree filename security audit",
    });
  }

  // 8. Circular local import cycle detection (bounded DFS)
  const adj = new Map<string, string[]>();
  for (const edge of snapshot.edges) {
    if (edge.typeOnly) continue;
    adj.set(edge.from, [...(adj.get(edge.from) ?? []), edge.to]);
  }
  const seenCycles = new Set<string>();
  const visiting = new Set<string>();
  const visitedNodes = new Set<string>();
  const stack: string[] = [];

  function findCycles(node: string) {
    if (seenCycles.size >= 5) return;
    visiting.add(node);
    stack.push(node);
    for (const next of adj.get(node) ?? []) {
      if (visiting.has(next)) {
        const start = stack.indexOf(next);
        if (start >= 0) {
          const cycle = [...stack.slice(start), next];
          const canon = [...cycle.slice(0, -1)].sort().join("->");
          if (!seenCycles.has(canon)) {
            seenCycles.add(canon);
            findings.push({
              id: `circular-import-${seenCycles.size}`,
              severity: "medium",
              status: "confirmed",
              category: "imports",
              title: `Circular module import detected (${cycle.length - 1} files)`,
              filePath: next,
              evidence: `Import cycle: ${cycle.join(" -> ")}`,
              explanation:
                "Circular runtime imports can leave exported bindings uninitialized depending on evaluation order.",
              impact: "Causes intermittent runtime errors and tightly couples modules together.",
              recommendedFix:
                "Extract shared types or helpers into a neutral module imported by both files.",
              confidence: "high",
              detectionMethod: "AST module dependency graph DFS",
            });
          }
        }
      } else if (!visitedNodes.has(next)) {
        findCycles(next);
      }
    }
    stack.pop();
    visiting.delete(node);
    visitedNodes.add(node);
  }
  for (const node of adj.keys()) {
    if (!visitedNodes.has(node)) findCycles(node);
  }

  // 9. Broken package scripts, missing entrypoints & duplicate module basenames
  if (rootManifest?.ecosystem === "node") {
    const testScript = rootManifest.scripts.test ?? "";
    if (/no test specified/i.test(testScript)) {
      findings.push({
        id: "placeholder-test-script",
        severity: "medium",
        status: "warning",
        category: "tests",
        title: "package.json still uses a failing placeholder test script",
        filePath: rootManifest.path,
        evidence: `"test": "${testScript}"`,
        explanation: "The default npm init placeholder test script exits with error code 1.",
        impact: "npm test fails unconditionally until replaced with a real test command.",
        recommendedFix:
          'Update "test" script in package.json to a real runner (e.g. "vitest run").',
        confidence: "high",
        detectionMethod: "package.json scripts inspection",
      });
    }
    if (
      snapshot.entryPoints.length === 0 &&
      snapshot.coverage.listedFiles > 0 &&
      !snapshot.frameworks.some((f) => f.name === "Next.js")
    ) {
      findings.push({
        id: "missing-entrypoint",
        severity: "low",
        status: "potential",
        category: "configuration",
        title: "No standard entrypoint file detected in root or src/",
        filePath: rootManifest.path,
        evidence: `No index/main/server/app entrypoint matched across ${snapshot.coverage.listedFiles} tree files.`,
        explanation:
          "Projects without an obvious entrypoint take longer for contributors and tooling to boot.",
        impact: "Unclear startup target for local execution or deployment.",
        recommendedFix:
          'Ensure package.json declares "main" / "scripts.start" or keep a clear index/main entrypoint.',
        confidence: "medium",
        detectionMethod: "Tree entrypoint role check",
      });
    }
  }

  // Flag duplicate source filenames outside framework routing conventions (page/layout/route/index/test)
  const basenameMap = new Map<string, string[]>();
  for (const file of snapshot.files) {
    if (file.status !== "analyzed" || file.role === "test" || file.role === "manifest") continue;
    const base = file.path.split("/").pop()?.toLowerCase() ?? "";
    if (!base || /^(?:index|page|layout|route|loading|error|not-found)\./.test(base)) continue;
    basenameMap.set(base, [...(basenameMap.get(base) ?? []), file.path]);
  }
  for (const [base, dupPaths] of basenameMap) {
    if (dupPaths.length >= 2) {
      findings.push({
        id: `duplicate-module-${base}`,
        severity: "info",
        status: "suggestion",
        category: "code-quality",
        title: `Duplicate module filename "${base}" (${dupPaths.length} locations)`,
        filePath: dupPaths[0]!,
        evidence: `Found identically named modules at: ${dupPaths.slice(0, 4).join(", ")}`,
        explanation:
          "Duplicate module names across folders can indicate copy-pasted helpers or confusing imports.",
        impact: "Makes IDE auto-imports ambiguous and risks diverging copies of logic.",
        recommendedFix:
          "Consolidate shared logic into a single module or give each file a more specific role name.",
        confidence: "medium",
        detectionMethod: "Tree basename collision check",
      });
    }
  }

  // Compute reproducible category scores
  const categoryScores: CategoryScore[] = CATEGORY_META.map((meta) => {
    const catFindings = findings.filter((f) => f.category === meta.category);
    const penalty = catFindings.reduce((sum, f) => sum + PENALTIES[f.severity], 0);
    return {
      category: meta.category,
      label: meta.label,
      score: Math.max(0, 100 - penalty),
      findingCount: catFindings.length,
      methodology: meta.methodology,
    };
  });

  const overallScore = Math.round(
    categoryScores.reduce((sum, c) => sum + c.score, 0) / categoryScores.length,
  );

  const counts = {
    confirmed: findings.filter((f) => f.status === "confirmed").length,
    potential: findings.filter((f) => f.status === "potential").length,
    warning: findings.filter((f) => f.status === "warning").length,
    suggestion: findings.filter((f) => f.status === "suggestion").length,
  };

  return {
    version: 2,
    repository: snapshot.repository,
    branch: snapshot.branch,
    commitSha: snapshot.commitSha,
    analyzedAt: new Date().toISOString(),
    overallScore,
    categoryScores,
    findings,
    counts,
    beforeAfter: previousSnapshot
      ? {
          previousSha: previousSnapshot.commitSha,
          previousAnalyzedAt: previousSnapshot.analyzedAt,
          previousScore: previousSnapshot.overallScore,
          scoreDelta: overallScore - previousSnapshot.overallScore,
        }
      : null,
    scopeNote:
      "Scores and findings are computed deterministically from the commit-pinned bounded file set. DevLens never auto-modifies repository files or executes untrusted scripts.",
  };
}
