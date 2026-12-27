# START HERE — DevLens V2 Beginner Guide (Simple Hinglish)

Welcome back to **DevLens**!  
**Tagline:** _Understand any codebase. Maintain every repository._

---

## 1. DevLens kya hai?

DevLens ek developer-first platform hai jo kisi bhi GitHub repository ko samajhne aur maintain karne mein madad karta hai. Iske **do main features** hain:

1. **Repo Intelligence (Bina Login ke Public Repos):**  
   Aap kisi bhi public GitHub repository ka URL paste karein -> DevLens uske files, frameworks, entry points, API routes, functions/classes, aur imports ko AST parser se padhta hai, aur **interactive React Flow graphs**, **Mermaid flowcharts**, aur **simple + technical explanations** dikhata hai.
2. **Repo Revival & Push Guardian (GitHub Login ke saath Private + Public Repos):**  
   Aap apna GitHub account connect karke apne private repositories bhi inspect kar sakte hain, broken imports / missing dependencies / missing tests / exposed secrets dhoondh sakte hain (**Repo Revival**), aur naye pushes/PRs par automatic warnings aur GitHub Check Runs paa sakte hain (**Push Guardian**).

---

## 2. Har Page aur Route kya karta hai?

| Page / Route                                                                                                                               | Kaam                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/page.tsx))                                        | Landing page — URL search box, dono main features, interactive architecture preview, aur dark/light theme toggle                                 |
| `/demo` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/demo/page.tsx))                               | Labeled interactive 3-pane workspace demo (bina GitHub API call ke static fixture se)                                                            |
| `/repo/[owner]/[repo]` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/repo/[owner]/[repo]/page.tsx)) | Full repository dashboard: Overview, Activity, Contributors, Code Explorer, Docs, Issues & PRs, aur **Architecture & Diagrams** 3-pane workspace |
| `/health` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/health/page.tsx))                           | **Repo Revival** — broken imports, outdated/vulnerable packages, missing tests/docs, secrets, suggested fixes, aur before/after comparison       |
| `/guardian` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/guardian/page.tsx))                       | **Push Guardian** — monitored repos manage karein, manual head scan run karein, aur push/PR alerts dekhein                                       |
| `/auth` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/auth/page.tsx))                               | GitHub App OAuth (PKCE) connection, accessible private/public repos list, aur disconnect/revoke                                                  |
| `/compare` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/compare/page.tsx))                         | Do public repositories ka side-by-side comparison aur report export                                                                              |
| `/methodology` ([page.tsx](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/src/app/methodology/page.tsx))                 | Data provenance, sampling limits, aur scoring logic                                                                                              |

---

## 3. Important Folders aur Files

- `src/app/api/` — Saare backend API endpoints (`/analyze`, `/files`, `/intelligence`, `/revival`, `/download`, `/auth/*`, `/guardian/*`, `/webhooks/github`)
- `src/lib/intelligence/` — AST parsing (TypeScript/JS + Python), file role detection, architecture inference, Mermaid diagrams
- `src/lib/ai/` — Optional, schema-validated AI explanation engine (keys nahi hain toh deterministic explanation fallback chalta hai)
- `src/lib/auth/` — AES-256-GCM encrypted HttpOnly cookie sessions, PKCE OAuth, CSRF checks, GitHub App JWT
- `src/lib/revival/` — Repo Revival rules, scoring, aur `.md` / `.json` report export
- `src/lib/guardian/` — Webhook HMAC-SHA256 verification, replay deduplication, changed-file static scanner
- `src/components/workspace/` & `src/components/diagrams/` — 3-pane resizable UI, React Flow graphs, Mermaid viewer, syntax-highlighted CodeViewer
- `tests/` — Unit, integration, security isolation, aur Playwright E2E tests

---

## 4. Local Run, Test aur Deploy kaise karein?

```powershell
# 1. Dependencies install karein
npm.cmd ci

# 2. Environment copy karein (optional keys ke liye)
Copy-Item .env.example .env.local

# 3. Development server start karein
npm.cmd run dev
```

Browser mein `http://127.0.0.1:3000` kholein.

```powershell
# Quality checks:
npm.cmd run format:check
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

GitHub App setup ke liye [docs/GITHUB_APP_SETUP.md](file:///c:/Users/gupta/OneDrive/Desktop/projects/devlens/DevLens/docs/GITHUB_APP_SETUP.md) padhein.
