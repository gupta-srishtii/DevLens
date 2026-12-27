# DevLens V2 Implementation Roadmap

## Branch & Preservation Policy

- Base history: 41 V1 commits (`main`) + 3 V2 engine audit/AST commits (`feat/change-impact-lab`).
- Active V2 development branch: `feature/devlens-v2`.
- All existing working features and tests remain intact and verified at every milestone.

## Milestones

1. **Phase 1 — Codebase Audit & Architecture Foundation** _(Completed)_
   - Inspect entire V1 + partial V2 codebase, tests, and config.
   - Branch `feature/devlens-v2` preserving all commits and uncommitted work.
   - Publish `docs/PRODUCT_VISION.md`, `docs/EXISTING_FEATURES.md`, `docs/ARCHITECTURE.md`, and `docs/IMPLEMENTATION_ROADMAP.md`.

2. **Phase 2 — Repo Intelligence, Visual Diagrams & AI Explanation Engine**
   - Install `@xyflow/react`, `mermaid`, and lightweight syntax highlighting (`highlight.js` or `prism-react-renderer`).
   - Build multi-ecosystem repository discovery (frameworks, manifests, lockfiles, entry points, API routes, configs, tests, branch selection).
   - Build AST/static symbol & import/export extraction (TS/JS via TypeScript compiler AST + Python/Go/JSON/YAML static extractors) and per-file simple + technical explanations with line evidence.
   - Build architecture detector + React Flow graph model + Mermaid flowcharts/sequence generators.
   - Build provider-independent AI explanation layer with Zod schema validation, file/line grounding, and deterministic fallback.

3. **Phase 3 — Professional Developer UI & Theme System**
   - Upgrade design tokens: deep graphite/near-black dark theme + crisp light theme toggle.
   - Redesign Landing Page around the two core pillars (_Repo Intelligence_ and _Repo Revival & Guardian_) with interactive architecture preview and demo.
   - Build 3-pane resizable Repository Analysis Workspace (Left: tree/search/filters; Main: Overview, Architecture, Dependencies, Code Flow, File Explanations, API Relationships; Right: Contextual explanation, related files, source evidence, metadata) with keyboard shortcuts (`?`, `/`, `[`, `]`, `j/k`).
   - Build dedicated `/health` (Repo Revival), `/guardian` (Push Guardian), and `/auth` (GitHub Connection) workspaces while keeping `/repo/[owner]/[repo]`, `/compare`, and `/methodology` working.

4. **Phase 4 — GitHub Authentication & Private Repository Security**
   - Implement GitHub App / OAuth PKCE + state flow (`/api/auth/github`, `/api/auth/callback`, `/api/auth/session`, `/api/auth/disconnect`).
   - Implement AES-256-GCM encrypted `HttpOnly` session storage, CSRF protection, installation/repository access verification, and private-code AI consent gate.
   - Publish `docs/GITHUB_APP_SETUP.md` and `docs/AUTHENTICATION_SECURITY.md`.

5. **Phase 5 — Repo Revival Diagnostic Engine**
   - Build evidence-based diagnostic scanner: broken/unresolved imports, missing/outdated/vulnerable dependency checks, missing tests, CI signal checks, missing docs, config issues, unused code candidates, large/suspicious files, maintenance checklist.
   - Compute reproducible category scores, suggested inspectable patches, before/after snapshot comparisons, and Markdown/JSON report downloads.

6. **Phase 6 — Push Guardian Continuous Monitoring**
   - Build GitHub App webhook handler (`/api/webhooks/github`) with `X-Hub-Signature-256` verification, delivery deduplication, and bounded async scan pipeline.
   - Detect broken imports, dependency mismatches, exposed secret patterns, risky config edits, and CI/static issues.
   - Publish GitHub Check Runs (when App credentials are configured) and surface alerts, PR check history, and commit findings in `/guardian`.

7. **Phase 7 — Developer Workflow & Downloads**
   - Public + authorized-private source ZIP download endpoint, HTTPS/SSH clone copy controls, VS Code / Cursor clone guides, diagram exports (SVG/Mermaid/JSON), and report exports.

8. **Phase 8 & 9 — Security Hardening, Performance & Multi-Ecosystem Testing**
   - Bounded file/byte/concurrency/rate-limit enforcement, SSRF/path-traversal/replay/cross-user isolation guards.
   - Test fixtures for Next.js, React, Node backend, Python, full-stack, large repos, unsupported languages, missing README, invalid manifests, circular/broken imports, and private access denial.
   - Full unit, integration, component, security, and Playwright desktop/mobile + axe E2E suites.

9. **Phase 10 & 11 — Documentation, Verification & Delivery**
   - Update `README.md`, `START_HERE.md`, `CHANGELOG.md`, and all `docs/*.md` guides with real verified screenshots.
   - Run full quality gate (`format:check`, `lint`, `typecheck`, `test`, `test:e2e`, `build`).
   - Commit coherent milestones and push `feature/devlens-v2`.
