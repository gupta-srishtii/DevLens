# DevLens Product Vision

**Tagline:** _Understand any codebase. Maintain every repository._

## Mission

DevLens is a developer-first codebase intelligence and repository maintenance platform. Unlike generic AI-wrapped dashboards that fabricate high-level summaries or invent metrics, DevLens combines **deterministic static source analysis**, **evidence-backed visual architecture**, **explainable repository diagnostics**, and **continuous GitHub App monitoring** into a single high-signal developer workspace.

## Core Product Pillars

### 1. Repo Intelligence (Public-First, Zero Login Required)

Any developer can paste a public GitHub repository URL (`https://github.com/owner/repo` or `owner/repo`) and understand how the project works without cloning it or signing in:

- **Repository Discovery:** Metadata, README, languages, framework/ecosystem detection, dependency manifests, lockfiles, directory structure, entry points, API routes, configuration files, and test suites.
- **Smart File Analysis:** Interactive folder tree and per-file intelligence covering purpose, exported functions/classes, incoming/outgoing imports, related tests, line-level evidence, beginner-friendly + technical explanations, and syntax-highlighted source preview.
- **Architecture & Visual Explanations:** Interactive React Flow dependency/module graphs and Mermaid architecture, API flow, execution flow, and sequence diagrams — every node and edge backed by inspected source code with explicit confidence and scope limits.
- **Provider-Independent AI Explanation Engine:** Optional schema-validated LLM explanations grounded strictly in inspected file paths, symbol names, and line ranges, with full deterministic fallback when no AI key is configured.
- **Developer Workflow Tools:** Source ZIP download, HTTPS/SSH clone commands, VS Code / Cursor instructions, diagram exports, and Markdown/JSON report exports.

### 2. Repo Revival & Push Guardian (Authenticated GitHub App Workspace)

Developers can connect their own GitHub account via a minimum-permission GitHub App / OAuth flow to inspect both public and authorized private repositories:

- **Repo Revival Diagnostic Engine:** Scans bounded repository trees/files and manifests to surface evidence-backed findings across broken/unresolved imports, missing/outdated/advisory-flagged dependencies, missing tests, CI failures (when trusted evidence exists), missing documentation, configuration mistakes, unused code candidates, oversized/suspicious files, and maintenance signals. Every finding includes severity, category, file path, line reference, evidence, impact, suggested patch/fix, confidence, and detection method — never modifying code automatically.
- **Push Guardian (Continuous Monitoring):** Signed GitHub App webhook ingestion (`push`, `pull_request`, `check_suite` / `check_run`) with delivery ID deduplication, asynchronous/bounded static scanning of changed files, secret/leak heuristics, broken import detection, risky config flags, GitHub Check Run reporting, and historical alert tracking in the DevLens dashboard.

## Design Principles

1. **Developer-First Aesthetics:** Deep graphite and near-black surfaces, restrained blue/cyan/green accents, crisp 1px borders, monospace technical metadata, sans-serif prose, high information density without clutter, and light + dark theme support.
2. **Evidence Over Magic:** Never invent dependencies, scores, routes, or test failures. Clearly separate confirmed errors, potential problems, warnings, and suggestions, as well as totals vs. bounded samples.
3. **Security & Isolation by Default:** Public analysis works without login; private repositories enforce strict server-side GitHub identity + installation authorization, encrypted HttpOnly sessions, CSRF protection, webhook HMAC verification, and zero arbitrary code execution on the DevLens server.
