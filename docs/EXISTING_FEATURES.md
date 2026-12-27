# Existing Features & Feature Gap Analysis

Audit date: 2026-12-27  
Base revision: `feat/change-impact-lab` (`926614f`, extending 41 commits on `main`) + preserved uncommitted UI files, now branched onto `feature/devlens-v2`.

## 1. What Already Exists in the Codebase (Verified from Source)

### Working V1 Core Platform (`main`, 41 commits)

- **Routes:**
  - `/` (`src/app/page.tsx`): Animated landing page (`src/components/landing.tsx`) with hero, repository URL input (`src/components/repo-input.tsx`), feature overview, workflow steps, and compare CTA.
  - `/repo/[owner]/[repo]` (`src/app/repo/[owner]/[repo]/page.tsx`): Shareable repository intelligence dashboard (`src/components/dashboard.tsx`) with 6 tabs: Overview, Activity, Contributors, Code explorer, Docs, Issues & PRs.
  - `/compare` (`src/app/compare/page.tsx`): Side-by-side comparison (`src/components/comparison.tsx`) of two repositories with proportional metric bars, language breakdowns, health checklists, and Markdown export.
  - `/methodology` (`src/app/methodology/page.tsx`): Transparent data provenance, sampling scope, and maintenance checklist weights.
- **API Endpoints:**
  - `GET /api/analyze?repo=...` (`src/app/api/analyze/route.ts`): Validates input via `repositorySchema`, applies per-process burst guard (`guardRequest` in `src/lib/api.ts`), rejects private repositories (`publicRepository`), fetches 9 bounded GitHub REST endpoints in batches of 3 (`src/lib/github/analyze.ts`), validates upstream JSON with Zod (`src/lib/github/schemas.ts`), computes analytics (`src/lib/analytics.ts`) and 6-signal weighted health (`src/lib/health.ts`).
  - `GET /api/files?repo=...&path=...` (`src/app/api/files/route.ts`): Lazy directory listing and UTF-8 text preview up to 100 KB (`src/lib/github/files.ts`), refusing binary/NUL/non-UTF-8 files.
- **Analytics & Exports:**
  - Language byte breakdown, 90-day UTC commit grouping, median issue resolution days, Markdown README heading/section heuristics, root-file technology markers (`src/lib/analytics.ts`).
  - Explainable 6-signal maintenance checklist (`src/lib/health.ts`) excluding unknown sources from the denominator.
  - Local browser downloads (`src/lib/reports.ts`) for `.md` and `.json` snapshots and combined comparison `.md` reports.
- **Quality & Delivery:**
  - Strict TypeScript (`noUncheckedIndexedAccess`), ESLint (`--max-warnings=0`), Prettier, Vitest + React Testing Library, Playwright + axe-core (`tests/e2e/platform.spec.ts`), security headers/CSP (`next.config.ts`), GitHub Actions CI (`.github/workflows/ci.yml`), Vercel config (`vercel.json`), and live smoke script (`scripts/smoke.mjs`).

### Existing Partial V2 Work (`feat/change-impact-lab`, commits `ae924b2`..`926614f` + uncommitted UI)

- **AST & Graph Engine (`src/lib/impact/*`):**
  - `parser.ts`: TypeScript compiler AST (`ts.createSourceFile` / memory-only `ts.createProgram`) extracting static `import`, `export ... from`, `require()`, dynamic `import()`, `import type`, and root `tsconfig.json`/`jsconfig.json` `baseUrl`/`paths`.
  - `paths.ts`: Path normalization, source/test/excluded path detection, local/extension/barrel/alias resolution.
  - `build.ts`, `graph.ts`: Dependency graph construction, cycle-safe reverse dependent traversal, candidate test matching.
  - `github.ts`, `input.ts`, `reports.ts`, `demo.ts`: Commit-pinned recursive tree + blob retrieval (capped at 40 files / 80 KB / 1.5 MB), PR base-commit analysis, guided checkout fixture demo, Markdown/JSON impact export.
- **API & Uncommitted UI:**
  - `GET /api/impact` (`src/app/api/impact/route.ts`).
  - Uncommitted `/lab`, `/lab/demo`, `src/components/impact/*`, `src/app/impact.css`, and navigation/landing updates.
  - **Note:** `src/components/landing-map.tsx` is currently unused due to uncommitted landing changes.

---

## 2. Reusable Functionality

| Module                                     | Reusable for V2                                                                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/github/client.ts`                 | Fixed-origin GitHub REST client, timeouts, byte-bounded streaming, rate-limit `Retry-After` mapping, `server-only` token isolation                       |
| `src/lib/repository.ts`                    | Strict `owner/repo` and HTTPS URL validation, path traversal rejection                                                                                   |
| `src/lib/api.ts`                           | Structured `apiError` mapping and `guardRequest` rate-limit protection                                                                                   |
| `src/lib/impact/parser.ts` & `paths.ts`    | Memory-only TypeScript AST parser and `tsconfig` alias / local import resolver (extendable for symbol/export extraction and Python/JSON/YAML inspection) |
| `src/lib/impact/github.ts`                 | Commit-pinned Git tree + blob fetcher with bounded concurrency and budgets                                                                               |
| `src/lib/analytics.ts` & `health.ts`       | Language bytes, commit activity, README parsing, explainable weighted checklist pattern                                                                  |
| `src/components/*` & `src/components/ui/*` | Radix tabs, button/panel primitives, Recharts activity chart, Markdown viewer, comparison view                                                           |

---

## 3. Feature Gap Analysis (Existing vs. DevLens V2 Vision)

| V2 Requirement                                     | Current State                                                 | Gap to Build                                                                                                                                                                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Repo Intelligence Discovery**                    | Fetches 9 root/metadata endpoints + 40 JS/TS blobs in `/lab`  | Unified discovery pipeline: branch selection, framework/manifest/lockfile parsing, entry points, API routes, configs, tests, multi-ecosystem support (TS/JS/Python/Go/Rust/config)                                                                                                  |
| **Smart File Analysis**                            | Raw file text preview in `/api/files` + import list in `/lab` | Per-file intelligence: functions/classes/exports extraction, purpose & role, simple + technical explanations, incoming/outgoing deps, related tests, line-range citations, syntax-highlighted preview                                                                               |
| **Project Architecture & Visual Diagrams**         | Custom SVG 3-column graph in `src/components/impact/`         | Automatic frontend/backend/API/DB/auth detection; **React Flow** interactive module/dependency/architecture graphs; **Mermaid** execution, API, and sequence flowcharts; diagram search, expand, zoom/pan, source navigation, SVG/MMD/JSON export                                   |
| **AI Explanation Engine**                          | None                                                          | Provider-independent schema-validated explanation service (OpenAI/Anthropic/Gemini-compatible server adapter) with strict file/line evidence grounding and deterministic non-AI fallback                                                                                            |
| **Professional Developer UI**                      | Midnight cyan/navy landing + V1 tabs + uncommitted `/lab`     | Unified developer command-center UX (VS Code/Linear/GitHub style), 3-pane resizable repository intelligence workspace, keyboard shortcuts, dark + light themes, dedicated Repo Health, Push Guardian, and GitHub Auth views                                                         |
| **GitHub Authentication & Private Repos**          | None (explicitly blocks private repos everywhere)             | GitHub App + OAuth/PKCE flow, encrypted HttpOnly session cookies, CSRF protection, installation & repo permission verification, cross-user isolation, private code consent gate before external AI                                                                                  |
| **Repo Revival Diagnostic Engine**                 | 6-signal root checklist (`health.ts`)                         | Multi-category diagnostics: broken imports, missing/outdated/vulnerable deps (manifest/lockfile/advisory checks), missing tests, CI evidence, docs, config mistakes, unused exports/files, large/suspicious files, suggested patches, before/after comparison, downloadable reports |
| **Push Guardian (Continuous Monitoring)**          | None                                                          | Signed GitHub App webhook endpoint (`/api/webhooks/github`), HMAC verification, delivery deduplication, changed-file safe static checks, secret leak detection, GitHub Check Runs publishing, monitoring dashboard & issue history                                                  |
| **Developer Workflow & Downloads**                 | `.md`/`.json` report exports only                             | Source ZIP download proxy/link (public + authorized private), HTTPS & SSH clone commands, VS Code / Cursor instructions, diagram exports                                                                                                                                            |
| **Multi-Ecosystem Test Fixtures & Security Tests** | 112 unit/integration tests + 13 Playwright E2E tests          | Fixtures for Next.js, React, Node backend, Python, full-stack, large/circular/broken/missing-README/invalid-manifest repos, plus auth isolation, webhook signature/replay, and security tests                                                                                       |
