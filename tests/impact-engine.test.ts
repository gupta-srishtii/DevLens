import { describe, it, expect } from "vitest";
import { parseImports, parseAliases } from "@/lib/impact/parser";
import { resolveLocalImport } from "@/lib/impact/paths";
import { selectImpact } from "@/lib/impact/graph";
import { createDemoSnapshot } from "@/lib/impact/demo";
import { impactReport } from "@/lib/impact/reports";
import { impactRequestSchema, pullRequestSchema } from "@/lib/impact/input";

describe("AST dependency extraction", () => {
  it("parses module forms rather than matching comments or strings", () => {
    const result = parseImports(
      "src/a.ts",
      `// import 'fake';\nconst text = "require('fake')";\nimport type { A } from './types';\nexport * from './barrel';\nconst value = require('./common');\nconst later = import('./lazy');\ntype T = import('./type').T;\nconst computed = import(variable);`,
    );
    expect(result.references.map((item) => item.specifier)).toEqual(
      expect.arrayContaining([
        "./types",
        "./barrel",
        "./common",
        "./lazy",
        "./type",
        "<nonliteral>",
      ]),
    );
    expect(result.references).toHaveLength(6);
    expect(result.references.find((item) => item.specifier === "./types")?.typeOnly).toBe(true);
    expect(result.references.find((item) => item.specifier === "./barrel")?.line).toBe(4);
  });
  it("retains syntax diagnostics", () =>
    expect(parseImports("broken.ts", "export const = ;").diagnostics.length).toBeGreaterThan(0));
  it("bounds module-reference extraction", () => {
    const result = parseImports(
      "many.ts",
      Array.from({ length: 150 }, (_, index) => `import './a${index}';`).join("\n"),
    );
    expect(result.references).toHaveLength(120);
    expect(result.diagnostics.join(" ")).toContain("Import limit");
  });
});
describe("local import resolution", () => {
  const files = new Set([
    "src/core/money.ts",
    "src/domain/index.ts",
    "src/util.mts",
    "src/legacy.cts",
  ]);
  it("supports extension substitution and barrel directory indexes", () => {
    expect(resolveLocalImport("src/domain/a.ts", "../core/money.js", files).target).toBe(
      "src/core/money.ts",
    );
    expect(resolveLocalImport("src/a.ts", "./domain", files).target).toBe("src/domain/index.ts");
    expect(resolveLocalImport("src/a.ts", "./util.mjs", files).target).toBe("src/util.mts");
    expect(resolveLocalImport("src/a.ts", "./legacy.cjs", files).target).toBe("src/legacy.cts");
  });
  it("reads commented tsconfig aliases without following executable config", () => {
    const { config, warnings } = parseAliases(
      '{ // root config\n"extends":"./base.json", "compilerOptions":{"baseUrl":".","paths":{"@/*":["src/*"]}}}',
    );
    expect(resolveLocalImport("src/a.ts", "@/core/money", files, config).target).toBe(
      "src/core/money.ts",
    );
    expect(warnings.join(" ")).toContain("extends");
  });
  it("distinguishes package and missing-local boundaries", () => {
    expect(resolveLocalImport("src/a.ts", "react", files).reason).toContain("External package");
    expect(resolveLocalImport("src/a.ts", "./missing", files).reason).toContain("not found");
    expect(resolveLocalImport("a.ts", "../../secret", files).target).toBeNull();
  });
  it("prefers a matching source module to a directory index", () => {
    expect(
      resolveLocalImport(
        "src/a.ts",
        "./feature",
        new Set(["src/feature.tsx", "src/feature/index.ts"]),
      ).target,
    ).toBe("src/feature.tsx");
  });
});
describe("change-to-dependent evidence", () => {
  it("walks direct and transitive dependents through barrels and aliases", () => {
    const selection = selectImpact(createDemoSnapshot(), ["src/core/money.ts"]);
    expect(selection.affected.find((item) => item.path === "src/domain/totals.ts")?.category).toBe(
      "direct",
    );
    expect(selection.affected.find((item) => item.path === "src/ui/Cart.tsx")?.chain).toEqual([
      "src/core/money.ts",
      "src/domain/totals.ts",
      "src/domain/index.ts",
      "src/ui/Cart.tsx",
    ]);
    expect(
      selection.candidateTests.some(
        (test) => test.path === "tests/checkout.spec.tsx" && test.basis === "dependency-path",
      ),
    ).toBe(true);
  });
  it("terminates cycles and excludes selected roots from inferred dependents", () => {
    const selection = selectImpact(createDemoSnapshot(), ["src/cycle/a.ts", "src/cycle/a.ts"]);
    expect(selection.roots).toHaveLength(1);
    expect(selection.affected.map((item) => item.path)).toEqual(["src/cycle/b.ts"]);
  });
  it("labels filename-only candidate tests as heuristics", () => {
    expect(
      selectImpact(createDemoSnapshot(), ["src/core/format.ts"]).candidateTests[0]?.basis,
    ).toBe("filename-heuristic");
  });
  it("never includes an unsupported file as a dependency root", () =>
    expect(selectImpact(createDemoSnapshot(), ["styles/theme.css"]).roots).toEqual([]));
  it("exports fixture provenance, exact paths, missing boundaries and limits", () => {
    const snapshot = createDemoSnapshot();
    const report = impactReport(snapshot, selectImpact(snapshot, ["src/core/money.ts"]));
    expect(report).toContain("LABELED FIXTURE DEMO");
    expect(report).toContain("src/domain/totals.ts");
    expect(report).toContain("Computed import");
    expect(report).toContain("not a prediction");
    expect(report).toContain("maxFiles");
  });
});
describe("PR validation", () => {
  it("accepts canonical public PR URLs", () =>
    expect(pullRequestSchema.parse("https://github.com/a/b/pull/12")).toMatchObject({
      fullName: "a/b",
      number: 12,
    }));
  it.each([
    "http://github.com/a/b/pull/1",
    "https://evil.com/a/b/pull/1",
    "https://github.com/a/b/pull/0",
    "https://github.com/a/b/pull/1/files",
    "https://github.com/a/b/pull/1?token=x",
    "https://user@github.com/a/b/pull/1",
  ])("rejects %s", (input) => expect(pullRequestSchema.safeParse(input).success).toBe(false));
  it("rejects a PR from a different selected repository", () =>
    expect(
      impactRequestSchema.safeParse({
        repository: "a/c",
        pullRequest: "https://github.com/a/b/pull/1",
      }).success,
    ).toBe(false));
});
