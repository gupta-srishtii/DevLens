import "server-only";
import { buildGraph } from "./build";
import { isSourcePath, isTestPath } from "./paths";
import { IMPACT_LIMITS } from "./types";

export const DEMO_SOURCES: Record<string, string> = {
  "src/core/money.ts": "export const formatMoney = (value: number) => '$' + value.toFixed(2);\n",
  "src/domain/totals.ts":
    "import { formatMoney } from '../core/money.js';\nexport const total = (prices: number[]) => formatMoney(prices.reduce((a, b) => a + b, 0));\n",
  "src/domain/index.ts": "export { total } from './totals';\n",
  "src/ui/Cart.tsx":
    "import { total } from '@domain/index';\nexport const Cart = () => <section>{total([20, 40])}</section>;\n",
  "src/ui/Checkout.tsx":
    "import { Cart } from './Cart';\nexport const Checkout = () => <main><Cart /></main>;\n",
  "src/app.ts":
    "import { Checkout } from './ui/Checkout';\nimport React from 'react';\nexport { Checkout };\n",
  "src/telemetry.ts": "const target = './adapter';\nexport const adapter = import(target);\n",
  "src/core/format.ts": "export const compact = (value: number) => String(value);\n",
  "tests/money.test.ts":
    "import { formatMoney } from '../src/core/money';\nimport { expect, test } from 'vitest';\ntest('currency', () => expect(formatMoney(20)).toBe('$20.00'));\n",
  "tests/totals.test.ts":
    "import { total } from '../src/domain';\nexport const checkTotal = () => total([20, 40]);\n",
  "tests/checkout.spec.tsx":
    "import { Checkout } from '../src/ui/Checkout';\nexport const checkCheckout = Checkout;\n",
  "tests/format.spec.ts": "export const manualCoveragePlaceholder = true;\n",
  "src/cycle/a.ts": "export { b } from './b';\nexport const a = 1;\n",
  "src/cycle/b.ts": "export { a } from './a';\nexport const b = 2;\n",
  "styles/theme.css": ":root { color-scheme: dark; }\n",
};
export function createDemoSnapshot() {
  const files = Object.entries(DEMO_SOURCES).map(([path, text], index) => ({
    path,
    sha: `fixture-${index}`,
    size: Buffer.byteLength(text),
    status: isSourcePath(path) ? ("parsed" as const) : ("unsupported" as const),
    reason: isSourcePath(path)
      ? "Explicit guided-demo source fixture."
      : "CSS is outside JS/TS module analysis.",
    isTest: isTestPath(path),
  }));
  return buildGraph(
    {
      version: 2,
      mode: "demo",
      repository: "fixture/checkout",
      commitSha: "demo-fixture-v2",
      branch: "Guided fixture",
      fetchedAt: "2026-11-23T00:00:00.000Z",
      files,
      warnings: [
        "Guided demo: all files and relationships come from the labeled checkout fixture, not a live GitHub repository.",
      ],
      limits: IMPACT_LIMITS,
      coverage: {
        treeFiles: files.length,
        listedFiles: files.length,
        eligibleFiles: files.filter((file) => isSourcePath(file.path)).length,
        parsedFiles: 0,
        fetchedBytes: files.reduce((sum, file) => sum + file.size, 0),
        treeTruncated: false,
        partial: false,
      },
      pullRequest: null,
    },
    DEMO_SOURCES,
    '{ "compilerOptions": { "baseUrl": ".", "paths": { "@domain/*": ["src/domain/*"] } } }',
  );
}
