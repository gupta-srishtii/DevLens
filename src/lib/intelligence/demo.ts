import { buildIntelligenceSnapshot } from "./engine";
import type { IntelligenceSnapshot } from "./types";

export const DEMO_REPO_SOURCES: Record<string, string> = {
  "package.json": JSON.stringify(
    {
      name: "acme-commerce-app",
      version: "1.4.0",
      dependencies: {
        next: "^16.0.0",
        react: "^19.0.0",
        zod: "^4.0.0",
        prisma: "^6.0.0",
      },
      devDependencies: {
        vitest: "^4.0.0",
        typescript: "^5.9.0",
      },
      scripts: { dev: "next dev", test: "vitest run" },
    },
    null,
    2,
  ),
  "tsconfig.json": JSON.stringify(
    { compilerOptions: { baseUrl: ".", paths: { "@/*": ["src/*"] } } },
    null,
    2,
  ),
  "README.md":
    "# Acme Commerce App\n\n## Installation\n\nRun `npm install`.\n\n## Usage\n\nStart with `npm run dev`.\n",
  "src/app/page.tsx": `import { OrderSummary } from "@/components/OrderSummary";\nexport default function HomePage() {\n  return <main><OrderSummary items={[25, 40]} /></main>;\n}\n`,
  "src/app/api/orders/route.ts": `import { NextResponse } from "next/server";\nimport { calculateTotal } from "@/lib/pricing";\nimport { saveOrder } from "@/services/order-service";\n\nexport async function POST() {\n  const total = calculateTotal([25, 40]);\n  return NextResponse.json(await saveOrder(total));\n}\n`,
  "src/components/OrderSummary.tsx": `import { calculateTotal } from "@/lib/pricing";\nexport function OrderSummary({ items }: { items: number[] }) {\n  return <section>Total: {calculateTotal(items)}</section>;\n}\n`,
  "src/lib/pricing.ts": `export function calculateTotal(items: number[]) {\n  return items.reduce((sum, n) => sum + n, 0);\n}\n`,
  "src/services/order-service.ts": `import { calculateTotal } from "@/lib/pricing";\nexport async function saveOrder(amount: number) {\n  return { ok: true, amount, verified: calculateTotal([amount]) };\n}\n`,
  "tests/pricing.test.ts": `import { calculateTotal } from "../src/lib/pricing";\nexport const runCheck = () => calculateTotal([10, 15]) === 25;\n`,
};

/** Generates a deterministic, explicitly labeled demo snapshot using the real AST/architecture engine. */
export function createIntelligenceDemo(): IntelligenceSnapshot {
  const treeEntries = Object.entries(DEMO_REPO_SOURCES).map(([path, content], i) => ({
    path,
    sha: `demo-sha-${String(i).padStart(32, "0")}`,
    size: Buffer.byteLength(content),
    mode: "100644",
  }));

  return buildIntelligenceSnapshot({
    repository: "fixture/acme-commerce-app",
    description: "LABELED DEMO FIXTURE — Deterministic Next.js + Prisma full-stack example.",
    defaultBranch: "main",
    branch: "main",
    branches: [{ name: "main", isDefault: true }],
    commitSha: "demo-fixture-v2-00000000000000000000",
    isPrivate: false,
    htmlUrl: "https://github.com/gupta-srishtii/DevLens",
    stars: 0,
    forks: 0,
    languageBytes: { TypeScript: 9200, JSON: 550 },
    treeEntries,
    treeTruncated: false,
    sources: DEMO_REPO_SOURCES,
    configText: DEMO_REPO_SOURCES["tsconfig.json"],
    readme: { path: "README.md", text: DEMO_REPO_SOURCES["README.md"]! },
    warnings: [
      "Guided fixture demo: files and architecture are derived by DevLens AST parsers from a static sample, not live GitHub API calls.",
    ],
  });
}
