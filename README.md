# DevLens

**Understand any codebase. See how it runs. Diagnose every repository.**

[![Next.js](https://img.shields.io/badge/Next.js-16-14161A?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-2563EB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-0284C7?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-059669?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![React Flow](https://img.shields.io/badge/React_Flow-13-7C3AED?style=flat-square)](https://reactflow.dev/)
[![Mermaid](https://img.shields.io/badge/Mermaid-13-EA580C?style=flat-square)](https://mermaid.js.org/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-14161A?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)

DevLens is a story-first codebase intelligence studio, interactive architecture canvas, and health checker for public GitHub repositories. Paste any repository URL to immediately see **what the project actually is**, **how requests flow step by step**, **what to improve or build next**, and **what needs fixing before you ship** — without login or manual setup.

---

## Problem -> Solution

```text
+------------------------------------------+      +----------------------------------------------+
| Traditional GitHub / Repo Tools          |      | DevLens Visual Studio                        |
+------------------------------------------+      +----------------------------------------------+
| 1. Opens on raw files, star counts &     | ---> | 1. Explains What It Is, Problem & Solution   |
|    contributor tables                    |      |    first with a "Start Reading Here" path    |
| 2. Forces manual guesswork across nested | ---> | 2. Animated Play/Step Execution Stage +      |
|    folders and config manifests          |      |    Drawable Canvas (Sticky Notes, Arrows,    |
|                                          |      |    Learning Path Highlight, PNG/SVG/JSON)    |
| 3. Hides real health issues & lacks      | ---> | 3. Repo Doctor + Upgrade Advisor with cited  |
|    actionable onboarding guidance        |      |    findings & copyable build prompts         |
+------------------------------------------+      +----------------------------------------------+
```

---

## How DevLens Works (System Architecture)

```mermaid
flowchart LR
  Input["GitHub Repo URL / Demo Fixture"] --> Loader["Repo Storyboard Loader (Tree -> Entrypoints -> Flow -> Advice)"]
  Loader --> API1["GET /api/intelligence (Commit-Pinned AST & Summary Engine)"]
  Loader --> API2["GET /api/analyze (Metadata, README, Tree & Telemetry)"]
  Loader --> API3["GET /api/revival (Repo Doctor Checks)"]

  API1 --> Story["Story Strip (PS / Solution / How It Works / TL;DR Path)"]
  API1 --> Stage["Animated Flow Stage (Play / Pause / Step Controls)"]
  API1 --> Canvas["Drawable React Flow Studio (Drag / Arrows / Sticky Notes / Export)"]
  API1 --> Advisor["Upgrade & Ideas Advisor (Gaps / Prompts / Roadmap)"]
  API3 --> Doctor["Repo Doctor (Circular Imports / Secrets / Scripts / Fix Steps)"]
  API2 --> Telemetry["Collapsible Raw GitHub Telemetry Drawer + Docs + Explorer"]
```

### Repo Analysis Pipeline

```mermaid
sequenceDiagram
  participant User as Developer / Student
  participant Studio as DevLens Story Studio
  participant Engine as AST + Summary Engine
  participant GitHub as GitHub REST API

  User->>Studio: Paste public GitHub URL or open /demo
  Studio->>GitHub: Fetch repository metadata, branches & recursive tree
  GitHub-->>Studio: Commit-pinned tree entries, manifests & README
  Studio->>Engine: Parse TS/JS/Python AST symbols, routes & local edges
  Engine-->>Studio: Story Summary, Flow Stages, Diagrams & Advisor Prompt Ideas
  Studio-->>User: Interactive Storyboard, Editable Canvas & Exportable Poster (PNG/SVG/JSON)
```

---

## Core Features

| Feature                               | What It Does                                                                                                                                                                                                                                                                | Works Without Login?   |
| :------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------- |
| **Story-First Explainer**             | Synthesizes plain-English **What This Repo Is**, **Problem It Solves**, **Solution**, **How It Runs**, **Tech Stack Badges**, and a **Start Reading Here** file path from inspected files & README (with source citations).                                                 | Yes                    |
| **Animated Flow Stage**               | Cartoon-clean interactive stepper (`Play`, `Pause`, `Prev`, `Next`, `Reset`) tracing data flow through frontend, API, services, storage, and output with clickable file chips.                                                                                              | Yes                    |
| **Drawable Flow Canvas**              | Powered by `@xyflow/react`: drag modules, draw custom arrows between handles, add/edit multi-color Sticky Notes, highlight the Learning Path, switch `Easy Flowchart` vs `Technical Architecture`, reset layout, and export **PNG**, **SVG**, or **JSON**.                  | Yes                    |
| **Upgrade & Ideas Advisor**           | Flags concrete gaps (missing tests, monolithic files, missing error boundaries, CI gaps), suggests stack-tailored next features with one-click **Copy Build Prompt**, and orders a **Beginner -> Intermediate -> Architecture** reading roadmap.                            | Yes                    |
| **Repo Doctor (`/health`)**           | Static diagnostics checking broken local imports, circular import loops, tracked `.env` files, literal secret patterns, missing `.env.example`, placeholder npm scripts, missing entrypoints, duplicate module names, and dependency advisories. Exports `.md` and `.json`. | Yes (Public repos)     |
| **Compare & Explorer**                | Side-by-side comparison (`/compare`), interactive file tree + code viewer, sanitized README docs viewer, and Mermaid sequence/API/architecture diagrams (`.mmd` / `.svg`).                                                                                                  | Yes                    |
| **Warm Poster Light & Obsidian Dark** | Default high-contrast Warm Studio Light theme (`#FBF9F5` canvas, `#14161A` ink, cobalt/coral/mint/violet highlights) with persistent toggle to Obsidian Studio Dark (`#0E1117`).                                                                                            | Yes                    |
| **GitHub Auth & Push Guardian**       | Optional private-repo PKCE OAuth (` /auth`) and signed webhook Push Guardian (`/guardian`), hidden from primary navigation unless GitHub App credentials are configured on the server.                                                                                      | Optional Server Config |

---

## Tech Stack

| Layer                     | Technology                                     | Role in DevLens                                                                      |
| :------------------------ | :--------------------------------------------- | :----------------------------------------------------------------------------------- |
| **Framework & Routing**   | Next.js 16 (App Router) & React 19             | SSR/client studio routes & server-side GitHub API endpoints                          |
| **Language & Validation** | TypeScript 5.9 (strict) & Zod 4                | Schema-validated API boundaries and typed engine models                              |
| **Styling & Motion**      | Tailwind CSS v4, custom Studio tokens & Motion | Warm Poster Studio Light / Obsidian Dark themes (`prefers-reduced-motion` aware)     |
| **Interactive Diagrams**  | `@xyflow/react` 13 & Mermaid 13                | Drawable module/sticky-note canvas, custom SVG/PNG poster exporter, Mermaid diagrams |
| **Static Analysis**       | TypeScript Compiler AST + Python parser        | Commit-pinned import resolution, cycle checks, symbol extraction & route detection   |
| **Code & Docs Viewers**   | Highlight.js, `react-markdown`, `remark-gfm`   | Syntax-highlighted source inspection and sanitized Markdown docs                     |
| **Quality & Testing**     | Vitest, Testing Library, Playwright & Axe      | Unit/integration specs, accessibility audits, and browser E2E flows                  |

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies from package-lock.json
npm ci

# 2. (Optional) Copy env template — public analysis works with zero env vars required
cp .env.example .env.local

# 3. Start local studio at http://127.0.0.1:3000
npm run dev

# 4. Run full verification (lint, typecheck, unit tests, production build)
npm run lint
npm run typecheck
npm test
npm run build
```

---

## Environment Variables (`.env.example`)

Public repository intelligence, Story & Canvas Studio, Advisor, Comparison, and Repo Doctor work out of the box with **no required keys**. Add variables in `.env.local` (or Vercel Project Settings) only when you want higher rate limits or optional server features:

| Variable                                                                                                                                         | Required?              | Purpose                                                                                 |
| :----------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------- | :-------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`                                                                                                                                   | Optional (Recommended) | Raises server-side GitHub REST rate limit from 60 to 5,000 requests/hour                |
| `NEXT_PUBLIC_SITE_URL`                                                                                                                           | Optional               | Canonical URL for OpenGraph metadata (defaults cleanly on Vercel)                       |
| `DEVLENS_AI_PROVIDER` / `DEVLENS_AI_API_KEY`                                                                                                     | Optional               | Enables optional schema-validated LLM narrative layer (`openai`, `gemini`, `anthropic`) |
| `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `DEVLENS_SESSION_SECRET` | Optional               | Unlocks private-repo OAuth (`/auth`) and signed webhook Push Guardian (`/guardian`)     |

---

## Deploy on Vercel

[vercel.json](./vercel.json) is preconfigured for Linux production builds (`npm ci`, `npm run build`) and extended serverless timeouts on `/api/analyze`, `/api/intelligence`, `/api/revival`, `/api/files`, `/api/download`, `/api/guardian/scan`, and `/api/webhooks/github`.

1. Connect the `gupta-srishtii/DevLens` GitHub repository in **Vercel** (`main` branch, Next.js framework preset).
2. Add `GITHUB_TOKEN` (and `NEXT_PUBLIC_SITE_URL`) under **Settings -> Environment Variables** if you expect heavy public traffic.
3. Click **Deploy** — pushing new commits to `main` automatically triggers Vercel production redeploys.

---

## Repository Structure

```text
src/
├── app/
│   ├── api/                 # Server routes (intelligence, analyze, revival, files, download, auth, webhooks)
│   ├── compare/             # Side-by-side repository comparison page
│   ├── demo/                # Deterministic interactive fixture studio
│   ├── health/              # Repo Doctor standalone diagnostics page
│   ├── methodology/         # Transparent data sources & checklist methodology
│   └── repo/[owner]/[repo]/ # Primary Story & Flow workspace route
├── components/
│   ├── diagrams/            # AnimatedFlowStage, Drawable ProjectFlowchart, MermaidViewer, ReactFlowGraph
│   ├── revival/             # Repo Doctor workspace UI
│   ├── ui/                  # Theme-aware Button, Panel, Tabs primitives
│   └── workspace/           # Story Overview Card, AdvisorPanel, 3-pane IntelligenceWorkspace, CodeViewer
└── lib/
    ├── ai/                  # Provider-independent server AI summary adapter
    ├── auth/                # PKCE OAuth & encrypted session helpers
    ├── diagrams/            # Canvas SVG/PNG poster exporter
    ├── github/              # Bounded REST client, tree/blob readers & Zod schemas
    ├── intelligence/        # AST engine, project summary synthesizer, advisor, languages & diagrams
    └── revival/             # Repo Doctor rules (cycles, tracked .env, secrets, scripts) & exporters
```
