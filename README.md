# DevLens

**Understand any codebase. Maintain every repository.**

[![Quality](https://github.com/gupta-srishtii/DevLens/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gupta-srishtii/DevLens/actions/workflows/ci.yml)

![DevLens landing page](docs/screenshots/landing.png)

DevLens is a developer-first codebase intelligence and repository maintenance platform built with Next.js App Router, strict TypeScript, React Flow, Mermaid, and the GitHub REST & App APIs.

## Two Core Pillars

### 1. Repo Intelligence (Public Without Login)

Paste any public GitHub URL or `owner/name` to understand an unfamiliar repository without cloning it:

- **Repository Discovery:** Languages, frameworks, manifests, lockfiles, entry points, API routes, configuration files, and tests across selected branches.
- **3-Pane Resizable Workspace (`/repo/[owner]/[repo]` & `/demo`):** Searchable file explorer, center analytical views, and contextual explanations with syntax-highlighted source previews.
- **Interactive Visual Diagrams:** React Flow architecture & file dependency graphs (zoom, pan, filter, expand modules, JSON export) plus evidence-backed Mermaid system architecture, API route flow, execution flow, and sequence diagrams (`.svg` & `.mmd` export).
- **Smart File Explanations & Optional AI Engine:** Deterministic beginner-friendly + technical explanations with line references and reverse dependents, plus an optional provider-independent, schema-validated AI explanation layer with strict evidence grounding.
- **Analytics, Comparison & Developer Workflow:** 30/60/90-day commit activity, contributor filters, sanitized README insights, side-by-side repository comparison (`/compare`), ZIP archive download, HTTPS/SSH clone copy, and VS Code/Cursor instructions.

### 2. Repo Revival & Push Guardian (GitHub Auth for Private & Monitored Repos)

Connect your own GitHub account via a minimum-permission PKCE OAuth / GitHub App flow (`/auth`):

- **Repo Revival (`/health`):** Evidence-backed diagnostic engine detecting broken relative imports, undeclared/unpinned/advisory-flagged dependencies, missing tests, missing README/setup sections, missing CI/gitignore, oversized or unreferenced modules, and secret patterns — complete with reproducible category scores, before/after commit deltas, suggested patches, and `.md`/`.json` report exports.
- **Push Guardian (`/guardian`):** Opt-in continuous monitoring via signed GitHub App webhooks (`/api/webhooks/github`) with `X-Hub-Signature-256` HMAC verification, delivery replay deduplication, changed-file static checks, GitHub Check Run reporting, and historical alert logs.

## Architecture Overview

```mermaid
flowchart LR
  UI["Developer Workspace (React Flow, Mermaid, 3-Pane Explorer)"] --> API["Next.js App Router APIs"]
  API --> Guard["Zod Validation, AES-256-GCM Sessions, CSRF, Rate Guard"]
  Guard --> Intel["Repo Intelligence & Diagram Engine (AST)"]
  Guard --> Revival["Repo Revival Diagnostics"]
  Guard --> Guardian["Push Guardian Webhook Scanner"]
  Intel --> GitHub["GitHub REST & App APIs"]
  Revival --> GitHub
  Guardian --> GitHub
```

## Tech Stack

| Layer           | Technology                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Application     | Next.js 16 App Router, React 19, strict TypeScript                                             |
| Visual Diagrams | React Flow (`@xyflow/react`), Mermaid (strict security mode), Recharts                         |
| Code & Docs     | TypeScript Compiler AST, Python static parser, `highlight.js`, `react-markdown` + `remark-gfm` |
| Styling & UI    | Tailwind CSS 4, dark/light theme tokens, Radix primitives, Motion for React, Lucide icons      |
| Security & Auth | AES-256-GCM HttpOnly sessions, PKCE OAuth, GitHub App JWT (`RS256`), HMAC-SHA256 webhooks, Zod |
| Testing         | Vitest, React Testing Library, Playwright + Microsoft Edge/Chromium, `@axe-core/playwright`    |

## Run Locally

Use **Node.js 22+** (Node 24 recommended).

```sh
git clone https://github.com/gupta-srishtii/DevLens.git
cd DevLens
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). On Windows PowerShell, use `npm.cmd` and `Copy-Item .env.example .env.local`.

### Environment Configuration

- Public repository analysis requires **no** environment variables (`GITHUB_TOKEN` is optional for higher GitHub REST rate limits).
- For private repositories and Push Guardian webhooks, configure the GitHub App variables described in [docs/GITHUB_APP_SETUP.md](docs/GITHUB_APP_SETUP.md).
- For optional AI explanations, set `DEVLENS_AI_PROVIDER` and `DEVLENS_AI_API_KEY` on the server; private repositories are never sent to external AI providers without explicit consent.

## Screenshots

![Repository dashboard](docs/screenshots/dashboard.png)

![3-pane Repo Intelligence workspace](docs/screenshots/intelligence-workspace.png)

![Repo Revival diagnostics](docs/screenshots/revival.png)

![Repository comparison](docs/screenshots/comparison.png)

## Documentation Map

- [Beginner Onboarding Guide (Hinglish)](START_HERE.md)
- [Product Vision](docs/PRODUCT_VISION.md)
- [Existing Features & Gap Analysis](docs/EXISTING_FEATURES.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Repo Intelligence Engine](docs/REPO_INTELLIGENCE.md)
- [Diagram Engine](docs/DIAGRAM_ENGINE.md)
- [Repo Revival Diagnostics](docs/REPO_REVIVAL.md)
- [Push Guardian](docs/PUSH_GUARDIAN.md)
- [GitHub App Setup](docs/GITHUB_APP_SETUP.md)
- [Authentication & Security](docs/AUTHENTICATION_SECURITY.md)
- [Testing Guide](docs/TESTING.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Demo Script](docs/DEMO_SCRIPT.md) & [Product Pitch](docs/PITCH.md)

## Quality & Testing

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

## Security & Scope Boundaries

- DevLens never executes repository code, scripts, or package hooks on the server.
- DevLens never modifies repository files automatically or exposes tokens in browser bundles, `localStorage`, or exported reports.
- AST symbol/import parsing currently targets TypeScript, JavaScript, and Python; other languages are reported honestly with file metadata and raw preview.
- Multi-instance production deployments should attach a shared database/queue adapter (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) and edge rate limiting.
