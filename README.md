# DevLens

**Understand any codebase from every angle. Diagnose every repository.**

`Next.js 16 (App Router)` · `React 19` · `TypeScript 5.9 (Strict)` · `Tailwind CSS v4` · `@xyflow/react 13` · `Mermaid 13` · `Motion 12` · `Vercel Ready`

DevLens is a creative, story-first codebase intelligence studio, drawable architecture canvas, and static health checker for public GitHub repositories. Paste any GitHub URL to explore what a project does, follow its request flow visually, trace starter files, and inspect evidence-backed health diagnostics — without login or setup.

---

## Bento Problem -> Solution Overview

```text
+--------------------------------------------+     +---------------------------------------------------+
| Traditional Code Browsers                  |     | DevLens Studio Workspace                          |
+--------------------------------------------+     +---------------------------------------------------+
| * Drops newcomers into deep folder trees   | --> | [Bento Overview] Analog TL;DR + Problem/Solution  |
|   and star/commit counters                 |     |                  + "Read These 3 Files First"       |
| * Hides how UI, API & storage connect      | --> | [Packet Relay]   Animated vector hops + Scrolly     |
|                                            |     |                  5-chapter guided code walkthrough  |
| * Static read-only diagrams; jargon slows  | --> | [Flow Canvas]    Drag nodes, sticky notes, arrows,  |
|   onboarding                               |     |                  Learning Path Trace, PNG/SVG/JSON  |
| * Manual hunts for broken imports & leaks  | --> | [Repo Doctor]    Cycle detection, tracked .env,     |
|                                            |     |                  failing scripts & copyable prompts |
+--------------------------------------------+     +---------------------------------------------------+
```

---

## System Architecture

```mermaid
flowchart TB
  URL["GitHub Repository URL or /demo Fixture"] --> Loader["Repo Storyboard Loader (Tree -> Entrypoints -> Flow -> Advice)"]
  Loader --> API1["GET /api/intelligence (Commit-Pinned AST & Summary Engine)"]
  Loader --> API2["GET /api/analyze (Repo Metadata, README & Telemetry)"]
  Loader --> API3["GET /api/revival (Repo Doctor Checks)"]

  subgraph Explainer["Creative Every-Angle Studio UI (src/components/)"]
    API1 --> Bento["explainer/BentoOverview (Analogy, Problem->Solution, Top-3 Path, Jargon Tooltips)"]
    API1 --> Packet["explainer/PacketStoryboard (Animated SVG Vector Relay)"]
    API1 --> Scrolly["explainer/ScrollyChapterDeck (01 Hook -> 05 Risks & Next Moves)"]
    API1 --> Canvas["diagrams/ProjectFlowchart (Lazy React Flow, Trace Lens, Sticky Notes, Export)"]
    API1 --> Advisor["advisor/AdvisorPanel (Gaps, Stack Prompts, Learning Roadmap)"]
    API3 --> Doctor["doctor/HealthWorkspace (Circular Imports, .env Secrets, Scripts)"]
    API2 --> Telemetry["Collapsible Raw GitHub Telemetry + Explorer + Docs"]
  end
```

### Request-Flow Pipeline

```mermaid
sequenceDiagram
  participant User as Developer / Student
  participant Studio as DevLens Story Studio
  participant AST as TS/JS & Python AST Engine
  participant GitHub as GitHub REST API

  User->>Studio: Paste public GitHub URL (or launch /demo)
  Studio->>GitHub: Fetch repo metadata, branches & commit-pinned tree
  GitHub-->>Studio: Bounded source blobs, manifests & README
  Studio->>AST: Extract symbols, HTTP routes, local imports & Jargon clues
  AST-->>Studio: ProjectSummary, Chapters, FlowStages, Mermaid & Advisor
  Studio-->>User: Interactive Bento, Packet SVG, Scrollytelling & Exportable Canvas
```

---

## Core Modules & Domain Map

| Domain Folder                | Key Files                                                                                                                          | Responsibility                                                                                                                   |
| :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| **Explainer Studio**         | `src/components/explainer/bento-overview.tsx`, `scrolly-chapters.tsx`, `packet-storyboard.tsx`, `jargon-tip.tsx`                   | Bento TL;DR & Top-3 starter path, 5-chapter Scrollytelling deck, vector packet relay SVG, inline plain-language jargon tooltips  |
| **Interactive Diagrams**     | `src/components/diagrams/project-flowchart.tsx`, `react-flow-graph.tsx`, `mermaid-viewer.tsx`, `src/lib/diagrams/export-canvas.ts` | Lazy-loaded React Flow canvas, **Trace Learning Path** lens, sticky notes, custom arrows, Mermaid charts, PNG/SVG/JSON export    |
| **Upgrade Advisor**          | `src/components/advisor/advisor-panel.tsx`, `src/lib/intelligence/advisor.ts`                                                      | Grounded improvement checks, stack-tailored feature prompts (copyable), and 3-tier reading roadmap                               |
| **Repo Doctor**              | `src/components/doctor/health-workspace.tsx`, `src/lib/revival/rules.ts`, `reports.ts`                                             | Broken imports, DFS circular dependency loops, tracked `.env` & literal secret scan, failing scripts, downloadable `.md`/`.json` |
| **AST & Summary Engine**     | `src/lib/intelligence/engine.ts`, `languages.ts`, `project-summary.ts`, `diagrams.ts`                                              | In-memory TS/JS AST + Python parsers, CLI-noise filter on Problem Statements, architecture layer inference                       |
| **Shared & Telemetry**       | `src/components/shared/`, `src/components/dashboard.tsx`, `file-explorer.tsx`, `comparison.tsx`                                    | Syntax-highlighted CodeViewer (`highlight.js`), clone/ZIP bar, side-by-side `/compare`, sanitized README viewer                  |
| **Optional Auth & Guardian** | `src/lib/auth/`, `src/lib/guardian/`, `src/app/auth/`, `src/app/guardian/`                                                         | Private-repo PKCE OAuth and signed webhooks (automatically hidden from primary nav unless configured on server)                  |

---

## Tech Stack

| Layer                   | Technology                                     | Usage                                                                                             |
| :---------------------- | :--------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| Framework               | Next.js 16 (App Router) & React 19             | Dynamic workspace routes, SSR pages & bounded serverless API handlers                             |
| Language & Validation   | TypeScript 5.9 (`strict`) & Zod 4              | Input validation, GitHub response parsing & strict AST/diagnostic types                           |
| Styling & Motion        | Tailwind CSS v4, custom Studio tokens & Motion | Warm Studio Light (`#FBF9F5`) default + Obsidian Dark (`#0E1117`), `prefers-reduced-motion` aware |
| Diagrams & Lazy Loading | `@xyflow/react` 13, Mermaid 13, `next/dynamic` | Lazy-loaded flow canvas, SVG/PNG poster exporter, strict-mode Mermaid graphs                      |
| Static Analysis         | TypeScript Compiler API + Python parser        | Safe non-executing AST symbol, route, import & cycle analysis                                     |
| Quality & Testing       | Vitest, Testing Library, Playwright, Axe       | Unit, component, security, browser E2E & WCAG 2 AA accessibility suites                           |

---

## Quick Start

```bash
# 1. Install dependencies from lockfile
npm ci

# 2. (Optional) Copy environment template — public repos need zero env vars
cp .env.example .env.local

# 3. Start development server at http://127.0.0.1:3000
npm run dev

# 4. Run verification suite
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

---

## Environment Variables (`.env.example`)

All public repository explainer modes, flowcharts, Repo Doctor, and comparisons run with zero required keys. Configure optional variables in `.env.local` or Vercel Environment Variables:

| Variable                                                                                                                                                            | Required    | Purpose                                                                              |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------- | :----------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`                                                                                                                                                      | Recommended | Increases server GitHub REST limit from 60 to 5,000 requests/hour                    |
| `NEXT_PUBLIC_SITE_URL`                                                                                                                                              | Optional    | Canonical origin for OpenGraph metadata                                              |
| `DEVLENS_AI_PROVIDER`, `DEVLENS_AI_API_KEY`, `DEVLENS_AI_MODEL`                                                                                                     | Optional    | Enables optional server-side LLM explanation layer (`openai`, `gemini`, `anthropic`) |
| `DEVLENS_SESSION_SECRET`, `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` | Optional    | Enables private-repo PKCE OAuth (`/auth`) and Push Guardian webhooks (`/guardian`)   |

---

## Deploy on Vercel

[vercel.json](./vercel.json) configures Next.js build commands (`npm ci`, `npm run build`) and extended serverless timeouts for `/api/analyze`, `/api/intelligence`, `/api/revival`, `/api/download`, `/api/files`, `/api/guardian/scan`, and `/api/webhooks/github`.

1. Import `gupta-srishtii/DevLens` in **Vercel** tracking branch `main`.
2. Add optional `GITHUB_TOKEN` (and `NEXT_PUBLIC_SITE_URL`) under **Project Settings -> Environment Variables**.
3. Deploy — pushes to `main` trigger production builds automatically.
