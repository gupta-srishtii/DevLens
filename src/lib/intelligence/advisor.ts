import type {
  AdvisorFeatureIdea,
  AdvisorImprovement,
  AdvisorReport,
  IntelligenceSnapshot,
  LearningRoadmapTier,
} from "./types";

/**
 * Generates an evidence-backed "What to Improve & What to Add Next" Advisor report
 * grounded strictly in inspected repository files, manifests, routes, tests, and AST graph.
 */
export function buildAdvisorReport(snapshot: IntelligenceSnapshot): AdvisorReport {
  const improvements: AdvisorImprovement[] = [];
  const nextFeatures: AdvisorFeatureIdea[] = [];
  const allPaths = snapshot.files.map((f) => f.path);
  const analyzed = snapshot.files.filter((f) => f.status === "analyzed");
  const rootManifest =
    snapshot.manifests.find((m) => m.path === "package.json") ?? snapshot.manifests[0];
  const stackLabel =
    snapshot.frameworks.map((f) => f.name).join(" + ") ||
    snapshot.languages[0]?.name ||
    "this stack";

  // 1. Concrete Improvements derived strictly from observed gaps
  if (snapshot.testFiles.length === 0) {
    improvements.push({
      id: "imp-add-tests",
      priority: "high",
      area: "tests",
      title: "Add an automated unit test suite",
      rationale: `0 test files were detected across ${snapshot.coverage.listedFiles} tree files, leaving core functions without regression coverage.`,
      evidenceFiles: snapshot.entryPoints.slice(0, 2).length
        ? snapshot.entryPoints.slice(0, 2)
        : analyzed.slice(0, 2).map((f) => f.path),
      actionStep:
        "Start by testing pure utility functions or route handlers with Vitest / pytest before refactoring.",
    });
  } else {
    const untestedCore = analyzed.filter(
      (f) => (f.role === "api-route" || f.role === "service") && f.relatedTests.length === 0,
    );
    if (untestedCore.length > 0) {
      improvements.push({
        id: "imp-untested-routes",
        priority: "medium",
        area: "tests",
        title: `Cover ${untestedCore.length} untested API / service module(s)`,
        rationale: `Existing tests were found (${snapshot.testFiles.length}), but key backend/service paths have no direct test import or filename match.`,
        evidenceFiles: untestedCore.slice(0, 3).map((f) => f.path),
        actionStep: `Add contract/unit assertions for ${untestedCore[0]!.path} covering valid input and failure responses.`,
      });
    }
  }

  const largeFiles = analyzed
    .filter((f) => (f.linesOfCode ?? 0) > 320 || f.size > 38_000)
    .sort((a, b) => (b.linesOfCode ?? b.size) - (a.linesOfCode ?? a.size));
  if (largeFiles.length > 0) {
    improvements.push({
      id: "imp-split-large",
      priority: "medium",
      area: "architecture",
      title: `Split oversized module ${largeFiles[0]!.path} (${largeFiles[0]!.linesOfCode ?? Math.round(largeFiles[0]!.size / 1024) + "KB"})`,
      rationale:
        "Large multi-responsibility modules raise merge conflicts and make partial re-renders or logic extraction harder.",
      evidenceFiles: largeFiles.slice(0, 3).map((f) => f.path),
      actionStep:
        "Extract pure helper functions and state cards into dedicated smaller components/modules.",
    });
  }

  const isNext = snapshot.frameworks.some((f) => f.name === "Next.js");
  if (isNext && !allPaths.some((p) => /(?:^|\/)error\.tsx$/i.test(p))) {
    improvements.push({
      id: "imp-next-error-boundary",
      priority: "medium",
      area: "reliability",
      title: "Add an App Router error boundary (error.tsx)",
      rationale:
        "Next.js was detected without a dedicated error.tsx fallback segment in the listed tree, so unexpected runtime throws can bubble to generic error views.",
      evidenceFiles: snapshot.entryPoints.slice(0, 2),
      actionStep:
        "Create app/error.tsx (or src/app/error.tsx) with an accessible retry button and error reset.",
    });
  }

  if (!allPaths.some((p) => p.startsWith(".github/workflows/"))) {
    improvements.push({
      id: "imp-ci-workflow",
      priority: "high",
      area: "ci-dx",
      title: "Automate lint, typecheck & tests in GitHub Actions",
      rationale: "No CI workflow was found under .github/workflows/.",
      evidenceFiles: rootManifest ? [rootManifest.path] : [],
      actionStep:
        "Add .github/workflows/ci.yml to verify builds and tests cleanly on every pull request.",
    });
  }

  const brokenImports = analyzed.filter((f) =>
    f.imports.some((i) => !i.target && i.specifier.startsWith(".")),
  );
  if (brokenImports.length > 0) {
    improvements.push({
      id: "imp-broken-imports",
      priority: "high",
      area: "reliability",
      title: `Resolve ${brokenImports.length} file(s) with unmapped relative imports`,
      rationale:
        "Relative import specifiers did not resolve cleanly against the commit-pinned tree, risking build errors.",
      evidenceFiles: brokenImports.slice(0, 3).map((f) => f.path),
      actionStep: `Check import paths inside ${brokenImports[0]!.path} or configure path aliases in tsconfig/jsconfig.`,
    });
  }

  if (snapshot.manifests.some((m) => m.ecosystem === "node") && snapshot.lockfiles.length === 0) {
    improvements.push({
      id: "imp-lockfile",
      priority: "medium",
      area: "ci-dx",
      title: "Commit a deterministic package lockfile",
      rationale:
        "No package-lock.json, pnpm-lock.yaml, yarn.lock, or bun.lock was found beside package.json.",
      evidenceFiles: ["package.json"],
      actionStep: "Run npm install once and commit package-lock.json for repeatable builds.",
    });
  }

  // 2. High-Value Features You Can Add Next (Tailored to actual detected stack & copyable prompt)
  const repoName = snapshot.repository.split("/")[1] ?? snapshot.repository;
  const firstRoute = snapshot.apiRoutes[0];
  const firstService = analyzed.find((f) => f.role === "service" || f.role === "lib");
  const firstUi = analyzed.find((f) => f.role === "page" || f.role === "component");

  if (snapshot.apiRoutes.length > 0 && !allPaths.some((p) => /health/i.test(p))) {
    nextFeatures.push({
      id: "feat-healthcheck",
      title: "Add a structured /api/health readiness endpoint",
      fitReason: `${repoName} exposes ${snapshot.apiRoutes.length} route handler(s) (${firstRoute?.path}), making a lightweight readiness check immediately useful for uptime monitors and deployments.`,
      targetStack: stackLabel,
      complexity: "Quick Win",
      implementationPrompt: `In ${snapshot.repository} (${stackLabel}), add a lightweight healthcheck endpoint following the pattern of ${firstRoute?.file ?? "existing routes"} that verifies config readiness and returns { status: "ok", timestamp } with unit tests.`,
    });
  }

  if (firstRoute && !snapshot.frameworks.some((f) => f.name === "Zod")) {
    nextFeatures.push({
      id: "feat-schema-validation",
      title: "Add runtime request/response schema validation",
      fitReason: `${firstRoute.method} ${firstRoute.path} parses caller payloads in ${firstRoute.file}; strict schema validation avoids silent runtime type drift.`,
      targetStack: stackLabel,
      complexity: "Quick Win",
      implementationPrompt: `Inspect ${firstRoute.file} in ${snapshot.repository} and add strict input validation (e.g. Zod for TS/JS or Pydantic for Python) returning typed 400 validation errors plus negative test cases.`,
    });
  }

  if (firstService || firstUi) {
    nextFeatures.push({
      id: "feat-interactive-docs-smoke",
      title: firstUi
        ? "Add keyboard shortcuts & interactive empty-state onboarding"
        : "Add CLI / programmatic examples & quick-start smoke script",
      fitReason: firstUi
        ? `Anchored in ${firstUi.path}, giving newcomers guided sample inputs or keyboard navigation reduces first-run friction.`
        : `Tailored for ${firstService?.path ?? repoName} so contributors can exercise the core flow in one step.`,
      targetStack: stackLabel,
      complexity: "Medium",
      implementationPrompt: `Building on ${firstUi?.path ?? firstService?.path ?? snapshot.entryPoints[0] ?? "the main entrypoint"} in ${snapshot.repository} (${stackLabel}), add a clean interactive sample preset / smoke verification flow without breaking existing tests.`,
    });
  }

  if (!snapshot.architecture.databaseSignals.length && snapshot.apiRoutes.length > 0) {
    nextFeatures.push({
      id: "feat-persistence-cache",
      title: "Add response caching & rate-limit resilience",
      fitReason: `Routes such as ${snapshot.apiRoutes
        .map((r) => r.path)
        .slice(0, 2)
        .join(", ")} benefit from bounded caching and retry-safe headers.`,
      targetStack: stackLabel,
      complexity: "Deep Build",
      implementationPrompt: `Add bounded cache headers and clean error recovery around API handlers (${snapshot.apiRoutes
        .map((r) => r.file)
        .slice(0, 2)
        .join(
          ", ",
        )}) in ${snapshot.repository} with tests verifying cache hits and failure states.`,
    });
  }

  if (nextFeatures.length === 0) {
    nextFeatures.push({
      id: "feat-architecture-tests",
      title: "Expand integration coverage for core execution flow",
      fitReason: `Strengthen reliability across ${
        analyzed
          .slice(0, 3)
          .map((f) => f.path)
          .join(", ") || repoName
      }.`,
      targetStack: stackLabel,
      complexity: "Quick Win",
      implementationPrompt: `In ${snapshot.repository} (${stackLabel}), write an end-to-end integration test covering the primary flow through ${snapshot.entryPoints[0] ?? analyzed[0]?.path ?? "the entrypoint"}.`,
    });
  }

  // 3. Learning Roadmap (Beginner -> Intermediate -> Architecture)
  const beginnerFiles: { path: string; why: string }[] = [];
  if (snapshot.readmeSummary) {
    beginnerFiles.push({
      path: snapshot.readmeSummary.path,
      why: "Explains repository goals, setup, and main commands.",
    });
  }
  if (rootManifest) {
    beginnerFiles.push({
      path: rootManifest.path,
      why: "Lists packages, runtime framework versions, and scripts.",
    });
  }
  if (snapshot.entryPoints[0]) {
    beginnerFiles.push({
      path: snapshot.entryPoints[0],
      why: "Primary application entrypoint where execution begins.",
    });
  }

  const intermediateFiles = analyzed
    .filter((f) => f.role === "page" || f.role === "component" || f.role === "api-route")
    .slice(0, 3)
    .map((f) => ({ path: f.path, why: f.purpose }));

  const architectureFiles = analyzed
    .filter(
      (f) => f.role === "service" || f.role === "lib" || f.role === "model" || f.role === "test",
    )
    .slice(0, 4)
    .map((f) => ({ path: f.path, why: `${f.purpose} (${f.importedBy.length} importer(s)).` }));

  const learningRoadmap: LearningRoadmapTier[] = [
    {
      level: "Beginner",
      goal: "Understand what the project builds, dependencies used, and where execution starts.",
      files: beginnerFiles.length
        ? beginnerFiles
        : snapshot.files.slice(0, 2).map((f) => ({ path: f.path, why: f.purpose })),
    },
    {
      level: "Intermediate",
      goal: "Trace screens, route handlers, and how user inputs reach the app.",
      files: intermediateFiles.length
        ? intermediateFiles
        : analyzed.slice(0, 3).map((f) => ({ path: f.path, why: f.purpose })),
    },
    {
      level: "Architecture",
      goal: "Master core services, module boundaries, data layer, and automated tests.",
      files: architectureFiles.length
        ? architectureFiles
        : analyzed.slice(-3).map((f) => ({ path: f.path, why: f.purpose })),
    },
  ];

  return {
    improvements,
    nextFeatures,
    learningRoadmap,
    evidenceSummary: `Derived from ${snapshot.coverage.analyzedFiles} AST-parsed source file(s), ${snapshot.manifests.length} manifest(s), and ${snapshot.testFiles.length} test file(s).`,
  };
}
