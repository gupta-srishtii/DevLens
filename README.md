<div align="center">

# DevLens

**Understand any codebase. Revive broken repos. Guard every push.**

[![Quality](https://github.com/gupta-srishtii/DevLens/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gupta-srishtii/DevLens/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![React Flow](https://img.shields.io/badge/React_Flow-Interactive-ff0072)
![Vercel Ready](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)

</div>

![DevLens landing page](docs/screenshots/landing.png)

---

## The Problem → The Solution

| Reading Raw GitHub Repos                                              | Using DevLens                                                                                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jumping between dozens of folders just to figure out what a repo does | **Explains the project first:** plain-English summary, **Problem Statement**, **Solution**, **Key Features**, and color-coded **Tech Stack** at the top |
| Guessing how files, API routes, and services connect                  | **Interactive Flowchart:** color-coded **React Flow** diagram with **Easy Flowchart** & **Technical Architecture** modes                                |
| Getting lost in raw stats like commit counts and stars                | **Stats below the fold:** metrics stay compact while architecture, file evidence, and source code lead                                                  |
| Discovering broken imports, missing tests, or leaked tokens late      | **Repo Revival & Push Guardian:** static diagnostics with patch suggestions and signed webhook checks                                                   |

---

## Visual Architecture Flow

```mermaid
flowchart LR
  Input["🔗 Paste GitHub URL"] --> Intel["⚙️ Repo Intelligence Engine (AST + Manifests)"]
  Intel --> Overview["📋 Project Overview Card (PS, Solution, Tech Stack)"]
  Intel --> Flow["🗺️ Interactive Flowchart (React Flow + Mermaid)"]
  Flow --> Inspector["🔍 File Evidence & Code Viewer (Easy / Technical)"]
  Intel --> Revival["🛠️ Repo Revival Diagnostics (/health)"]
  Webhook["🔔 GitHub Push / PR Webhook"] --> Guardian["🛡️ Push Guardian Scanner (/guardian)"]

  style Input fill:#162436,stroke:#56d4dd,color:#e6edf3
  style Intel fill:#162436,stroke:#58a6ff,color:#e6edf3
  style Overview fill:#122922,stroke:#3fb950,color:#e6edf3
  style Flow fill:#162436,stroke:#56d4dd,color:#e6edf3
  style Inspector fill:#292214,stroke:#d29922,color:#e6edf3
  style Revival fill:#221c35,stroke:#a371f7,color:#e6edf3
  style Guardian fill:#221c35,stroke:#a371f7,color:#e6edf3
```

---

## Core Features

| Feature                                        | What It Does                                                                                                                                                                        | Access / Setup                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Repo Intelligence (`/repo/[owner]/[repo]`)** | **What / PS / Solution** overview, color-coded tech badges, **Easy vs. Technical** toggle, branch selector, ZIP download & clone commands                                           | **Works out of the box (No login)**             |
| **Interactive Flowchart & Diagrams**           | Color-coded React Flow execution flowchart (**Cyan** UI, **Blue** API, **Emerald** Logic, **Amber** Data/Config, **Violet** Auth/Tests) + Mermaid diagrams (`.svg` / `.mmd` export) | **Works out of the box (No login)**             |
| **Smart File Explorer**                        | Lazy folder tree, `highlight.js` syntax-highlighted previews, line-level symbols, imports & reverse dependents                                                                      | **Works out of the box (No login)**             |
| **Repository Comparison (`/compare`)**         | Side-by-side metrics, languages, and maintenance checklists with Markdown export                                                                                                    | **Works out of the box (No login)**             |
| **Offline Demo Tour (`/demo`)**                | Full interactive 3-pane workspace & flowchart using a labeled deterministic fixture                                                                                                 | **Works out of the box (No GitHub API calls)**  |
| **Repo Revival (`/health`)**                   | Scans broken relative imports, missing/advisory dependencies, missing tests/README/CI, and secret patterns with before/after score deltas                                           | **Public: No login** · Private: GitHub App Auth |
| **Push Guardian (`/guardian`)**                | Signed GitHub App webhook checks (`push`, `pull_request`), replay deduplication, secret & import scanning, Check Run publishing                                                     | **Requires GitHub App & Webhook setup**         |
| **Optional AI Explanations**                   | Provider-independent schema-validated summaries strictly cited to analyzed files (private repos never sent without consent)                                                         | **Optional `DEVLENS_AI_*` keys**                |

![Repository dashboard showing project explanation and analytics](docs/screenshots/dashboard.png)

![Interactive 3-pane Repo Intelligence workspace and flowchart](docs/screenshots/intelligence-workspace.png)

---

## Quick Start

Requires **Node.js 22+** (Node 24 recommended).

```sh
# 1. Clone and install dependencies
git clone https://github.com/gupta-srishtii/DevLens.git
cd DevLens
npm ci

# 2. Copy the environment template (works immediately for public repos even with empty values)
cp .env.example .env.local

# 3. Start the local dev server
npm run dev
```

Open `http://127.0.0.1:3000`. On Windows PowerShell, use `npm.cmd` and `Copy-Item .env.example .env.local`.

### Run Tests & Build

```sh
npm test        # Vitest unit, integration, security, and component suites
npm run build   # Production build
```

Additional checks: `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run test:e2e`.

---

## Environment Variables

All keys live in `.env.local` (copied from [`.env.example`](.env.example)). **Public repository analysis requires zero API keys.**

| Variable                                                                                                         | Required?                  | Purpose                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`                                                                                                   | Optional                   | Server-only read-only PAT; raises GitHub REST limit from 60 to 5,000 req/hr                                                      |
| `NEXT_PUBLIC_SITE_URL`                                                                                           | Optional                   | Canonical origin for metadata (`http://localhost:3000` locally)                                                                  |
| `DEVLENS_SESSION_SECRET`                                                                                         | For Auth in prod           | 32+ byte secret for AES-256-GCM encrypted `HttpOnly` session cookies                                                             |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY` | For Private Repos & Checks | Minimum-permission GitHub App OAuth PKCE & installation token signing (see [docs/GITHUB_APP_SETUP.md](docs/GITHUB_APP_SETUP.md)) |
| `GITHUB_WEBHOOK_SECRET`                                                                                          | For Push Guardian          | HMAC-SHA256 secret validating incoming `/api/webhooks/github` payloads                                                           |
| `DEVLENS_AI_PROVIDER`, `DEVLENS_AI_API_KEY`, `DEVLENS_AI_MODEL`, `DEVLENS_AI_BASE_URL`                           | Optional                   | Server-only LLM explanation provider (deterministic fallback runs automatically when unset)                                      |

---

## Deploy on Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fgupta-srishtii%2FDevLens)

1. Import `gupta-srishtii/DevLens` in **Vercel** (Next.js preset, `npm ci`, `npm run build` — already configured in [`vercel.json`](vercel.json)).
2. Deploy right away for public repositories, or add optional `GITHUB_TOKEN` / GitHub App variables in **Project Settings → Environment Variables**.
3. For multi-instance production persistence of Push Guardian alerts and Revival baselines, attach a shared database/queue adapter as documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Repository Structure

```text
src/
├── app/                 # App Router pages (/, /demo, /repo/[owner]/[repo], /health, /guardian, /auth, /compare, /methodology)
│   └── api/             # Server route handlers (analyze, intelligence, files, download, revival, auth/*, guardian/*, webhooks/github)
├── components/
│   ├── auth/            # GitHub App connection UI
│   ├── diagrams/        # React Flow interactive flowchart & Mermaid viewer
│   ├── guardian/        # Push Guardian dashboard & alert timeline
│   ├── revival/         # Repo Revival diagnostic findings & patch viewer
│   ├── ui/              # Radix/CVA button, panel, and tab primitives
│   └── workspace/       # Project Overview card, 3-pane explorer, code viewer & clone bar
├── hooks/               # Abortable client analysis hook
└── lib/
    ├── ai/              # Schema-validated, evidence-grounded AI explainer
    ├── auth/            # AES-256-GCM sessions, PKCE OAuth, CSRF & GitHub App JWT
    ├── github/          # Fixed-origin GitHub REST client, schemas, file & blob cache
    ├── guardian/        # Webhook HMAC verification & changed-file static scanner
    ├── impact/          # Shared TypeScript AST parser & local path resolution engine
    ├── intelligence/    # Repo discovery, project summary, file explanations & Mermaid builders
    ├── revival/         # 7-category diagnostic engine & Markdown/JSON exports
    └── storage/         # Persistence store for Guardian & Revival baselines
docs/                    # Architecture, security, GitHub App setup, testing & deployment guides
tests/                   # Vitest unit/integration/security suites & Playwright E2E + axe checks
```

---

## More Documentation

- [Beginner Onboarding Guide (Hinglish)](START_HERE.md) · [Architecture](docs/ARCHITECTURE.md) · [GitHub App Setup](docs/GITHUB_APP_SETUP.md)
- [Authentication & Security](docs/AUTHENTICATION_SECURITY.md) · [Repo Intelligence](docs/REPO_INTELLIGENCE.md) · [Diagram Engine](docs/DIAGRAM_ENGINE.md)
- [Repo Revival](docs/REPO_REVIVAL.md) · [Push Guardian](docs/PUSH_GUARDIAN.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md)
