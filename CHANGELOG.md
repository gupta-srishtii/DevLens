# Changelog

All notable changes to DevLens are documented here.

## [2.0.0-v2] — feature/devlens-v2

### Added

- **Repo Intelligence Engine (`src/lib/intelligence/`):** Multi-ecosystem discovery (TypeScript, JavaScript, Python, manifests, lockfiles, frameworks, entry points, API routes), branch selection, AST symbol/import/export extraction, and deterministic beginner + technical file explanations.
- **Interactive Diagram Engine (`src/components/diagrams/`):** React Flow architecture & dependency graphs with zoom/pan/node expansion/JSON export, plus strict-mode Mermaid architecture, API flow, execution flow, and sequence diagrams with `.svg`/`.mmd` export.
- **Optional AI Explanation Layer (`src/lib/ai/explainer.ts`):** Provider-independent, Zod-validated explanations with file-citation filtering, private-repo consent gating, and deterministic fallback.
- **Developer-First UI (`src/components/workspace/`, `developer-ui.css`):** Light/dark theme toggle, 3-pane resizable workspace, `highlight.js` syntax-highlighted previews, `/demo`, `/health`, `/guardian`, and `/auth` routes.
- **GitHub Auth & Private Repository Isolation (`src/lib/auth/`):** PKCE OAuth, AES-256-GCM encrypted `HttpOnly` sessions, CSRF checks, GitHub App JWT support, and token revocation.
- **Repo Revival (`src/lib/revival/`):** Reproducible 7-category diagnostic scoring, broken import/dependency/advisory/test/doc/config/secret checks, suggested patches, before/after commit delta, and `.md`/`.json` exports.
- **Push Guardian (`src/lib/guardian/`):** Signed webhook endpoint (`/api/webhooks/github`) with `X-Hub-Signature-256` verification, delivery deduplication, changed-file scanner, Check Run publishing, and manual scan support.
- **Developer Workflow (`/api/download`, `WorkflowBar`):** Source ZIP download, HTTPS/SSH clone copy, and VS Code/Cursor instructions.
- **Testing:** Multi-ecosystem fixture suites (`tests/intelligence.test.ts`), security/isolation/Revival/Guardian suites (`tests/security-revival-guardian.test.ts`), and expanded Playwright E2E journeys.

## [1.0.0] — main

### Added

- Next.js 16 / React 19 public GitHub repository intelligence dashboard, side-by-side comparison, 6-signal explainable maintenance checklist, file explorer, sanitized README insights, Markdown/JSON exports, and CI workflow.
