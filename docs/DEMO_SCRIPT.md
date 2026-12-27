# DevLens V2 Demo Script

1. **Landing Page (`/`):**
   - Point out the tagline (_"Understand any codebase. Maintain every repository."_), dark/light theme switcher, and the two pillars (Repo Intelligence vs. Repo Revival & Push Guardian).
   - Click through the **Architecture Preview** tabs (`Architecture`, `File Flow`, `Revival & Guardian`).
2. **Interactive Repo Intelligence Demo (`/demo`):**
   - Show the 3-pane resizable workspace using the labeled `fixture/acme-commerce-app` project.
   - Switch center tabs: **Overview** -> **Architecture** (click a React Flow layer node to expand files) -> **Dependencies** (highlight file edges) -> **Code flow** (view Mermaid diagrams & export `.svg`/`.mmd`) -> **API relationships**.
   - Click `src/lib/pricing.ts` on the left to inspect its beginner & technical explanation, symbols, and reverse dependents on the right.
3. **Live Public Repository (`/repo/vercel/ms`):**
   - Enter `vercel/ms` on the home search bar without logging in.
   - Show Overview, Activity chart, Code explorer with `highlight.js` syntax preview, and **Architecture & Diagrams** tab, plus **Download ZIP** and **Open in IDE** instructions.
4. **Repo Revival (`/health`):**
   - Run diagnostics on `vercel/ms` or a sample repository; filter findings by `confirmed` / `warning` / `suggestion`, inspect suggested patches, and export the `.md` report.
5. **GitHub Connection & Push Guardian (`/auth` & `/guardian`):**
   - Show minimum-permission GitHub App OAuth setup and how signed push/PR webhooks scan changed files without mutating repository code.
