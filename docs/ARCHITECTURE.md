# DevLens V2 Architecture

DevLens is a full-stack Next.js App Router codebase intelligence, repository diagnostic, and continuous maintenance platform. Public repository analysis requires no login; private repository inspection and Push Guardian require explicit GitHub authentication and repository installation verification.

## High-Level System Architecture

```mermaid
flowchart TB
  Browser["Developer Browser (Workspace UI, React Flow, Mermaid)"]
  subgraph NextServer["Next.js App Router Server (server-only boundaries)"]
    PublicAPI["Public APIs: /api/analyze, /api/files, /api/intelligence, /api/revival, /api/download"]
    AuthAPI["Auth APIs: /api/auth/github, /api/auth/callback, /api/auth/session, /api/auth/disconnect"]
    GuardianAPI["Guardian APIs: /api/guardian/repos, /api/webhooks/github"]
    Engine["Core Engines: Discovery, AST & Symbol Analyzer, Architecture & Diagram Builder, Repo Revival, AI Explainer"]
    Security["Security Layer: Zod Validation, Session Encryption (AES-256-GCM), CSRF, Rate Limiter, Public/Private Access Guard"]
    Store["Persistence Store: Monitored Repos, Webhook Dedupe, Scan History, Before/After Snapshots"]
  end
  GitHub["GitHub REST & App APIs (api.github.com)"]
  AI["Optional External AI Provider (Server-only, opt-in for private code)"]

  Browser --> PublicAPI
  Browser --> AuthAPI
  Browser --> GuardianAPI
  PublicAPI --> Security
  AuthAPI --> Security
  GuardianAPI --> Security
  Security --> Engine
  Security --> Store
  Engine --> GitHub
  Engine -.->|"Only if configured & consented"| AI
```

## Module Boundaries

| Directory / Module          | Responsibility                                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/`                  | Pages (`/`, `/repo/[owner]/[repo]`, `/compare`, `/health`, `/guardian`, `/auth`, `/methodology`) and API route handlers                                      |
| `src/components/workspace/` | 3-pane resizable repository intelligence workspace, file tree, syntax-highlighted code preview, keyboard shortcuts                                           |
| `src/components/diagrams/`  | React Flow interactive architecture/dependency graphs and Mermaid flowchart/sequence viewers with export                                                     |
| `src/components/revival/`   | Repo Revival diagnostics, severity filters, suggested patch viewer, before/after comparison                                                                  |
| `src/components/guardian/`  | Push Guardian connected repos, alerts, PR check summaries, historical scan timeline                                                                          |
| `src/lib/github/`           | Fixed-origin GitHub REST client (`client.ts`), schemas (`schemas.ts`), V1 snapshot analyzer (`analyze.ts`), file browser (`files.ts`), branch/ZIP helpers    |
| `src/lib/intelligence/`     | Multi-step repository discovery, AST symbol/import/export analysis (TS/JS + Python/config parsers), architecture detector, diagram generator, file explainer |
| `src/lib/ai/`               | Provider-independent, Zod-validated AI explanation engine with strict file/line evidence verification and deterministic fallback                             |
| `src/lib/auth/`             | GitHub App / OAuth PKCE & state validation, encrypted HttpOnly cookies, user + installation permission verification, CSRF checks                             |
| `src/lib/revival/`          | Evidence-based diagnostic rules, manifest/lockfile/vulnerability analyzer, reproducible category scoring, patch suggestions                                  |
| `src/lib/guardian/`         | Webhook HMAC-SHA256 verification, delivery deduplication, changed-file safe static analyzer, secret detector, GitHub Check Run client                        |
| `src/lib/storage/`          | File-backed JSON store (with clean adapter interface for Postgres/Redis in multi-instance production)                                                        |

## Security & Trust Boundaries

1. **Public vs. Private Isolation:** Public endpoints reject `repository.private === true` unless called with a verified user session whose GitHub identity AND DevLens installation both grant access to that exact repository.
2. **Credential Protection:** OAuth tokens and GitHub App private keys never enter client bundles, `localStorage`, URLs, logs, or exported reports. Session cookies are `HttpOnly`, `SameSite=Lax`, `Secure` (in production), and AES-256-GCM encrypted.
3. **No Arbitrary Execution:** Repository files, scripts, `package.json` hooks, or `tsconfig` extensions are never executed on the DevLens server. AST parsing uses memory-only compiler hosts.
4. **AI Privacy & Grounding:** Private repository code is blocked from external AI calls unless the user explicitly enables AI explanations for that session/request. LLM outputs are validated against discovered files/symbols before rendering.
5. **Webhook Integrity:** Incoming GitHub webhooks require valid `X-Hub-Signature-256` HMAC signatures, unique `X-GitHub-Delivery` IDs (replay prevention), and active monitoring opt-in for the target repository.

## Data & Persistence Model

- **Local / Single-Instance Default:** Local encrypted/JSON persistence under `DEVLENS_DATA_DIR` (defaults to `.devlens-data/` outside Git) stores monitored repository configurations, webhook delivery IDs, scan history, and Repo Revival baselines so the app works without paid infrastructure.
- **Multi-Instance Production:** Documented adapter boundary for PostgreSQL + Redis/worker queue when scaling across serverless instances.
