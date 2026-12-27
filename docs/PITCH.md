# DevLens Pitch

## Problem

Joining an unfamiliar repository or reviewing an inherited project takes hours of tab-switching across GitHub trees, manifests, CI logs, and local clones. Generic AI tools often hallucinate routes, invent dependencies, or expose private code without clear evidence.

## Solution

**DevLens** — _Understand any codebase. Maintain every repository._

1. **Repo Intelligence:** Paste any public GitHub URL (zero login) to get an AST-backed 3-pane developer workspace with React Flow architecture & dependency graphs, Mermaid execution/API/sequence flowcharts, syntax-highlighted code previews, and beginner + technical explanations cited to real lines.
2. **Repo Revival & Push Guardian:** Connect a minimum-permission GitHub App to inspect private repositories, run deterministic diagnostic audits (broken imports, missing/advisory packages, missing tests, secret leaks) with inspectable patch suggestions, and guard pushes/PRs via signed webhooks and GitHub Check Runs.

## Why DevLens Stands Out

- **Zero hallucinated architecture:** Every graph node, diagram edge, and finding is backed by inspected source blobs and commit SHAs.
- **Developer-first UX:** Graphite & near-black workspace, resizable panes, keyboard shortcuts, light/dark themes, and direct clone/ZIP workflows.
- **Security by construction:** AES-256-GCM HttpOnly sessions, PKCE OAuth, private-repo access verification, private-AI opt-in gating, and signed webhook replay protection.
