# DevLens

**Diagram-first codebase intelligence & repository health checker.**

`Next.js 16` · `React 19` · `TypeScript 5.9` · `Tailwind CSS v4` · `@xyflow/react 13` · `Mermaid 13` · `Motion 12`

Paste any public GitHub URL to inspect its architecture, trace execution flows step by step, annotate an interactive canvas, and audit imports, tests, and config risks without cloning or signing in.

---

## System Architecture

```mermaid
flowchart TB
  URL["GitHub Repository URL or /demo"] --> Loader["Repo Storyboard Loader (Tree -> Entrypoints -> Flow -> Advice)"]
  Loader --> API1["GET /api/intelligence (AST & Flow Engine)"]
  Loader --> API2["GET /api/analyze (Metadata, README & Explorer)"]
  Loader --> API3["GET /api/revival (Repo Doctor Checks)"]

  API1 --> Packet["PacketStoryboard (Animated SVG Hop Relay)"]
  API1 --> Canvas["ProjectFlowchart (React Flow Canvas, Trace Lens, Sticky Notes, PNG/SVG/JSON)"]
  API1 --> Bento["BentoOverview + ScrollyChapterDeck + Jargon Tooltips"]
  API1 --> Advisor["AdvisorPanel (Improvements, Copyable Build Prompts, Roadmap)"]
  API3 --> Doctor["HealthWorkspace (Broken/Circular Imports, .env Secrets, Scripts)"]
  API2 --> Telemetry["Collapsible Telemetry Drawer, Code Explorer & Docs"]
```

### Request-Flow Pipeline

```mermaid
sequenceDiagram
  participant User as Developer
  participant App as DevLens Workspace
  participant Engine as AST & Summary Engine
  participant GitHub as GitHub REST API

  User->>App: Enter GitHub repo URL
  App->>GitHub: Fetch branch ref, commit tree, manifests & README
  GitHub-->>App: Bounded repository tree & source blobs
  App->>Engine: Extract TypeScript/JS/Python AST symbols, routes & local edges
  Engine-->>App: Diagrams, Bento summary, 5-chapter walkthrough & health findings
  App-->>User: Interactive SVG/React Flow workspace with file & line citations
```

---

## Modules & Tech Stack

| Domain                 | Key Files                                                                                                                          | Role                                                                                  |
| :--------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| Explainer Views        | `src/components/explainer/bento-overview.tsx`, `packet-storyboard.tsx`, `scrolly-chapters.tsx`, `jargon-tip.tsx`                   | Animated packet SVG relay, Bento visual overview, 5-chapter scrollytelling & tooltips |
| Flow Canvas & Mermaid  | `src/components/diagrams/project-flowchart.tsx`, `react-flow-graph.tsx`, `mermaid-viewer.tsx`, `src/lib/diagrams/export-canvas.ts` | Lazy React Flow studio, Learning Path trace, sticky notes & PNG/SVG/JSON export       |
| Upgrade Advisor        | `src/components/advisor/advisor-panel.tsx`, `src/lib/intelligence/advisor.ts`                                                      | Evidence-backed gap checks, stack prompts & 3-tier reading roadmap                    |
| Repo Doctor            | `src/components/doctor/health-workspace.tsx`, `src/lib/revival/rules.ts`                                                           | Broken/circular import check, tracked `.env` & secret scan, `.md`/`.json` reports     |
| AST & Discovery Engine | `src/lib/intelligence/engine.ts`, `languages.ts`, `project-summary.ts`, `diagrams.ts`                                              | In-memory TS/JS/Python static parsing, route detection & CLI-free summaries           |
| Brand & Motion         | `src/components/brand.tsx`, `src/components/shared/mascot.tsx`, `src/components/shared/cursor-fx.tsx`                              | Geometric DevLens mark, vector developer mascot & GPU cursor spotlight                |
| Core Stack             | Next.js 16 App Router, React 19, TypeScript 5.9, Tailwind v4, Zod 4                                                                | SSR workspace, schema-validated endpoints, Vitest + Playwright + Axe                  |

---

## Quick Start

```bash
npm ci
cp .env.example .env.local   # Optional: public repos work without any env vars
npm run dev                  # http://127.0.0.1:3000
```

Verification commands:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

---

## Environment Variables (`.env.example`)

Public analysis runs with zero keys configured. Optional variables go in `.env.local` or Vercel Environment Variables:

| Name                                                                                                                                                                | Requirement            | Purpose                                                  |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------- | :------------------------------------------------------- |
| `GITHUB_TOKEN`                                                                                                                                                      | Optional (Recommended) | Increases GitHub REST rate limit from 60 to 5,000 req/hr |
| `NEXT_PUBLIC_SITE_URL`                                                                                                                                              | Optional               | Canonical origin for metadata                            |
| `DEVLENS_AI_PROVIDER`, `DEVLENS_AI_API_KEY`, `DEVLENS_AI_MODEL`                                                                                                     | Optional               | Server-side AI summary provider                          |
| `DEVLENS_SESSION_SECRET`, `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` | Optional               | Private repo GitHub App OAuth & Push Guardian webhooks   |

---

## Deploy on Vercel

1. Connect the `gupta-srishtii/DevLens` repository to Vercel on branch `main` ([vercel.json](./vercel.json) configures `npm ci`, `npm run build`, and function timeouts).
2. Add optional `GITHUB_TOKEN` (and `NEXT_PUBLIC_SITE_URL`) in Vercel Project Settings -> Environment Variables.
3. Deploy — commits pushed to `main` redeploy automatically.
