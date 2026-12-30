# Progress

## 2026-12-30 — Explain-First Dashboard, Colorful Flowchart, Cleanup & Vercel Readiness

- Removed dead/orphaned files (`src/components/landing-map.tsx`, `src/components/impact/*`, `src/app/lab/*`, `src/app/impact.css`, `docs/V2_AUDIT.md`, `docs/ROADMAP.md`) while preserving all active libraries and test suites.
- Added `src/lib/intelligence/project-summary.ts` and `ProjectOverviewCard` to explain What the project is, Problem Statement, Solution, Key Features, and color-coded Tech Stack Badges at the top of `/repo/[owner]/[repo]`.
- Added `ProjectFlowchart` (`@xyflow/react`) with color-coded layers (Cyan Frontend, Blue API, Emerald Services, Amber Data/Config, Violet External/Tests), clickable nodes with file/code evidence, pan/zoom/reset controls, and Easy Flowchart vs. Technical Architecture toggle.
- Hardened unauthenticated GitHub rate limits via bounded file budgets (<=18 blobs without a token) and `src/lib/github/blob-cache.ts` shared across `/api/intelligence` and `/api/files`.
- Refined landing page with subtle fluid surface motion, crisp microcopy, `data-scroll-behavior="smooth"`, and step-by-step loading states.

## 2026-12-27 — DevLens V2: Repo Intelligence, Visual Diagrams, Repo Revival & Push Guardian

- Preserved all 41 V1 commits (`main`) and 3 V2 AST commits (`feat/change-impact-lab`), plus uncommitted Change Impact Lab files, and created dedicated branch `feature/devlens-v2`.
- Completed Phase 1 codebase audit and published `docs/PRODUCT_VISION.md`, `docs/EXISTING_FEATURES.md`, updated `docs/ARCHITECTURE.md`, and `docs/IMPLEMENTATION_ROADMAP.md`.
- Built Phase 2 Repo Intelligence Engine (`src/lib/intelligence/`): multi-ecosystem discovery (TypeScript/JavaScript AST + Python static parser + manifests/lockfiles/frameworks/entry points/API routes), branch selection, beginner + technical per-file explanations, React Flow architecture & dependency graphs, strict-mode Mermaid flowcharts & sequence diagrams, and provider-independent AI explainer (`src/lib/ai/explainer.ts`) with Zod validation and zero-config fallback.
- Built Phase 3 & Phase 7 Developer UI (`src/components/workspace/`, `src/components/diagrams/`, `src/app/developer-ui.css`): deep graphite dark theme + crisp light theme toggle, redesigned landing page with interactive Architecture Preview, 3-pane resizable repository intelligence workspace, `highlight.js` code viewer, ZIP download (`/api/download`), HTTPS/SSH clone copy, VS Code/Cursor guide, and dedicated `/demo`, `/health`, `/guardian`, and `/auth` routes.
- Built Phase 4 GitHub Authentication & Isolation (`src/lib/auth/`, `/api/auth/*`): PKCE + state OAuth flow, AES-256-GCM encrypted `HttpOnly` session cookies, CSRF validation, GitHub App JWT support, private repo permission verification, private-AI consent gate, and token revocation.
- Built Phase 5 & Phase 6 Repo Revival & Push Guardian (`src/lib/revival/`, `src/lib/guardian/`, `src/lib/storage/store.ts`): 7-category deterministic diagnostics with reproducible scores, suggested patches, before/after commit deltas, `.md`/`.json` report exports, signed GitHub App webhook endpoint (`/api/webhooks/github`) with `X-Hub-Signature-256` verification, delivery deduplication, changed-file scanner, and GitHub Check Run support.
- Added comprehensive multi-ecosystem, security isolation, Repo Revival, and Push Guardian test suites (`tests/intelligence.test.ts`, `tests/security-revival-guardian.test.ts`) and expanded Playwright E2E coverage (`tests/e2e/platform.spec.ts`).
- Published `START_HERE.md`, `docs/REPO_INTELLIGENCE.md`, `docs/DIAGRAM_ENGINE.md`, `docs/REPO_REVIVAL.md`, `docs/PUSH_GUARDIAN.md`, `docs/GITHUB_APP_SETUP.md`, `docs/AUTHENTICATION_SECURITY.md`, `docs/DEMO_SCRIPT.md`, `docs/PITCH.md`, and upgraded `README.md`.

## 2026-11-23 — V2 audit and source-evidence engine

- Preserved the 41-commit V1 history and started `feat/change-impact-lab` from verified remote `main` (`916a316`).
- Completed the evidence-based audit in `V2_AUDIT.md` and built the TypeScript AST import-path engine (`src/lib/impact/*`).

## 2026-11-22 — V1 Repository inspection, build & delivery

- Implemented all ten V1 product phases, verified 81 Vitest tests, 13 Playwright E2E journeys, live `octocat/Hello-World` smoke check, and remote GitHub Actions CI run `44993026837`.
