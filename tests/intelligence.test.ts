import { describe, it, expect } from "vitest";
import { buildIntelligenceSnapshot } from "@/lib/intelligence/engine";
import { buildAdvisorReport } from "@/lib/intelligence/advisor";
import { createIntelligenceDemo } from "@/lib/intelligence/demo";
import { buildCanvasSvg } from "@/lib/diagrams/export-canvas";

function makeTree(sources: Record<string, string>) {
  return Object.entries(sources).map(([path, content], idx) => ({
    path,
    sha: `sha-${String(idx).padStart(36, "0")}`,
    size: Buffer.byteLength(content),
    mode: "100644",
  }));
}

describe("Repo Intelligence multi-ecosystem engine", () => {
  it("analyzes a Next.js App Router project with routes, components, and Mermaid diagrams", () => {
    const sources = {
      "package.json": JSON.stringify({
        name: "next-sample",
        dependencies: { next: "^16.0.0", react: "^19.0.0", prisma: "^6.0.0" },
      }),
      "package-lock.json": "{}",
      "tsconfig.json": JSON.stringify({
        compilerOptions: { baseUrl: ".", paths: { "@/*": ["src/*"] } },
      }),
      "README.md": "# Next Sample\n## Installation\nnpm i\n## Usage\nnpm run dev",
      "src/app/page.tsx": `import { Hero } from "@/components/Hero";\nexport default function Page() { return <Hero />; }`,
      "src/components/Hero.tsx": `export function Hero() { return <section>Hello</section>; }`,
      "src/app/api/users/route.ts": `import { listUsers } from "@/services/users";\nexport async function GET() { return Response.json(listUsers()); }`,
      "src/services/users.ts": `export function listUsers() { return []; }`,
      "tests/users.test.ts": `import { listUsers } from "../src/services/users";\nexport const ok = listUsers().length === 0;`,
    };
    const snap = buildIntelligenceSnapshot({
      repository: "sample/nextjs",
      description: "Next.js fixture",
      defaultBranch: "main",
      branch: "main",
      branches: [{ name: "main", isDefault: true }],
      commitSha: "a".repeat(40),
      isPrivate: false,
      htmlUrl: "https://github.com/sample/nextjs",
      stars: 10,
      forks: 2,
      languageBytes: { TypeScript: 4000 },
      treeEntries: makeTree(sources),
      treeTruncated: false,
      sources,
      configText: sources["tsconfig.json"],
      readme: { path: "README.md", text: sources["README.md"] },
    });

    expect(snap.frameworks.map((f) => f.name)).toEqual(
      expect.arrayContaining(["Next.js", "React", "Prisma"]),
    );
    expect(snap.apiRoutes).toEqual([
      expect.objectContaining({
        method: "GET",
        path: "/api/users",
        file: "src/app/api/users/route.ts",
      }),
    ]);
    expect(snap.architecture.databaseSignals.length).toBeGreaterThan(0);
    expect(snap.diagrams.map((d) => d.kind)).toEqual(
      expect.arrayContaining(["architecture", "api-flow", "execution-flow", "sequence"]),
    );
    const serviceFile = snap.files.find((f) => f.path === "src/services/users.ts");
    expect(serviceFile?.importedBy).toContain("src/app/api/users/route.ts");
    expect(serviceFile?.relatedTests).toContain("tests/users.test.ts");
    expect(snap.projectSummary.whatIsIt).toContain("Next.js fixture");
    expect(snap.projectSummary.problemStatement.length).toBeGreaterThan(10);
    expect(snap.projectSummary.solution.length).toBeGreaterThan(10);
    expect(snap.projectSummary.howItWorks.length).toBeGreaterThan(10);
    expect(snap.projectSummary.startReadingHere.length).toBeGreaterThan(0);
    expect(snap.projectSummary.citations.length).toBeGreaterThan(0);
    expect(snap.projectSummary.techStack.some((b) => b.label.includes("Next.js"))).toBe(true);
    expect(snap.projectSummary.flowStages.length).toBeGreaterThanOrEqual(3);

    const advisor = buildAdvisorReport(snap);
    expect(advisor.nextFeatures.length).toBeGreaterThan(0);
    expect(advisor.nextFeatures[0]!.implementationPrompt).toContain("sample/nextjs");
    expect(advisor.learningRoadmap).toHaveLength(3);

    const svg = buildCanvasSvg(
      [
        {
          id: "n1",
          x: 20,
          y: 20,
          title: "page.tsx",
          subtitle: "Entry",
          tag: "FRONTEND",
          color: "#2563EB",
        },
        {
          id: "note1",
          x: 280,
          y: 20,
          title: "Sticky Note",
          subtitle: "Check validation here",
          tag: "STICKY NOTE",
          color: "#D97706",
          isNote: true,
        },
      ],
      [],
      "sample/nextjs",
      false,
    );
    expect(svg).toContain("<svg");
    expect(svg).toContain("page.tsx");
    expect(svg).toContain("Check validation here");
  });

  it("filters raw CLI commands out of synthesized Problem Statement", () => {
    const sources = {
      "README.md":
        "# Quick Tool\n\n## Problem\n\n$ npm install quick-tool && npx quick-tool --init\n\n```bash\ncurl -s https://example.com | sh\n```\n",
      "package.json": JSON.stringify({ name: "quick-tool", dependencies: { zod: "^4.0.0" } }),
      "src/index.ts": `export function runTool() { return "ok"; }\n`,
    };
    const snap = buildIntelligenceSnapshot({
      repository: "sample/quick-tool",
      description: "Formats developer configs cleanly.",
      defaultBranch: "main",
      branch: "main",
      branches: [{ name: "main", isDefault: true }],
      commitSha: "f".repeat(40),
      isPrivate: false,
      htmlUrl: "https://github.com/sample/quick-tool",
      stars: 0,
      forks: 0,
      languageBytes: { TypeScript: 600 },
      treeEntries: makeTree(sources),
      treeTruncated: false,
      sources,
      readme: { path: "README.md", text: sources["README.md"] },
    });
    expect(snap.projectSummary.problemStatement).not.toContain("npm install");
    expect(snap.projectSummary.problemStatement).not.toContain("curl");
    expect(snap.projectSummary.problemStatement.length).toBeGreaterThan(25);
  });

  it("analyzes a React + Vite project with hooks and circular imports without infinite loops", () => {
    const sources = {
      "package.json": JSON.stringify({
        dependencies: { react: "^19.0.0" },
        devDependencies: { vite: "^6.0.0" },
      }),
      "src/main.tsx": `import { useCounter } from "./hooks/useCounter"; export const Main = useCounter;`,
      "src/hooks/useCounter.ts": `import { helperA } from "../lib/a"; export function useCounter() { return helperA(); }`,
      "src/lib/a.ts": `import { helperB } from "./b"; export function helperA() { return helperB; }`,
      "src/lib/b.ts": `import { helperA } from "./a"; export const helperB = 1; export const refA = helperA;`,
    };
    const snap = buildIntelligenceSnapshot({
      repository: "sample/react-spa",
      description: null,
      defaultBranch: "main",
      branch: "main",
      branches: [{ name: "main", isDefault: true }],
      commitSha: "b".repeat(40),
      isPrivate: false,
      htmlUrl: "https://github.com/sample/react-spa",
      stars: 1,
      forks: 0,
      languageBytes: { TypeScript: 2000 },
      treeEntries: makeTree(sources),
      treeTruncated: false,
      sources,
    });

    expect(snap.files.find((f) => f.path === "src/hooks/useCounter.ts")?.role).toBe("hook");
    expect(snap.edges.some((e) => e.from === "src/lib/a.ts" && e.to === "src/lib/b.ts")).toBe(true);
    expect(snap.edges.some((e) => e.from === "src/lib/b.ts" && e.to === "src/lib/a.ts")).toBe(true);
  });

  it("analyzes a Node.js Express backend and detects HTTP routes", () => {
    const sources = {
      "package.json": JSON.stringify({ dependencies: { express: "^4.19.0" } }),
      "src/server.ts": `import express from "express";\nconst app = express();\napp.get("/health", () => {});\napp.post("/items", () => {});`,
    };
    const snap = buildIntelligenceSnapshot({
      repository: "sample/node-api",
      description: null,
      defaultBranch: "main",
      branch: "main",
      branches: [{ name: "main", isDefault: true }],
      commitSha: "c".repeat(40),
      isPrivate: false,
      htmlUrl: "https://github.com/sample/node-api",
      stars: 0,
      forks: 0,
      languageBytes: { TypeScript: 1200 },
      treeEntries: makeTree(sources),
      treeTruncated: false,
      sources,
    });

    expect(snap.frameworks.some((f) => f.name === "Express")).toBe(true);
    expect(snap.apiRoutes.map((r) => `${r.method} ${r.path}`)).toEqual([
      "GET /health",
      "POST /items",
    ]);
  });

  it("analyzes a Python FastAPI project and reports unsupported languages honestly", () => {
    const sources = {
      "requirements.txt": "fastapi==0.115.0\nsqlalchemy==2.0.0\n",
      "main.py": `from fastapi import FastAPI\nfrom .services import compute\napp = FastAPI()\n@app.get("/ping")\ndef ping():\n    return compute()\n`,
      "services.py": `def compute():\n    return {"ok": True}\n`,
      "native/engine.rs": `fn main() { println!("rust"); }`,
    };
    const snap = buildIntelligenceSnapshot({
      repository: "sample/python-api",
      description: null,
      defaultBranch: "main",
      branch: "main",
      branches: [{ name: "main", isDefault: true }],
      commitSha: "d".repeat(40),
      isPrivate: false,
      htmlUrl: "https://github.com/sample/python-api",
      stars: 0,
      forks: 0,
      languageBytes: { Python: 2000, Rust: 400 },
      treeEntries: makeTree(sources),
      treeTruncated: false,
      sources,
    });

    expect(snap.frameworks.some((f) => f.name === "FastAPI")).toBe(true);
    expect(snap.apiRoutes).toEqual([
      expect.objectContaining({ method: "GET", path: "/ping", file: "main.py" }),
    ]);
    const rustFile = snap.files.find((f) => f.path === "native/engine.rs");
    expect(rustFile?.status).toBe("unsupported");
    expect(rustFile?.simpleExplanation).toContain("not deeply parsed");
  });

  it("handles missing README, malformed package.json, and builds the full-stack demo cleanly", () => {
    const sources = {
      "package.json": "{ bad json",
      "src/index.ts": `import { missing } from "./missing"; export const x = missing;`,
    };
    const snap = buildIntelligenceSnapshot({
      repository: "sample/broken",
      description: null,
      defaultBranch: "main",
      branch: "main",
      branches: [{ name: "main", isDefault: true }],
      commitSha: "e".repeat(40),
      isPrivate: false,
      htmlUrl: "https://github.com/sample/broken",
      stars: 0,
      forks: 0,
      languageBytes: { TypeScript: 500 },
      treeEntries: makeTree(sources),
      treeTruncated: false,
      sources,
      readme: null,
    });
    expect(snap.readmeSummary).toBeNull();
    expect(snap.manifests[0]?.parseError).toContain("Malformed JSON");

    const demo = createIntelligenceDemo();
    expect(demo.repository).toBe("fixture/acme-commerce-app");
    expect(demo.coverage.analyzedFiles).toBeGreaterThanOrEqual(6);
  });
});
