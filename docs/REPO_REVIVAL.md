# Repo Revival Diagnostic Engine

Implemented in `src/lib/revival/` and surfaced at `/health`.

## Diagnostic Categories

| Category        | What Is Checked                                                                                                                                             | Detection Method                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `imports`       | Broken/unresolved relative imports, non-literal dynamic imports                                                                                             | Commit-pinned tree & AST resolution             |
| `dependencies`  | Malformed manifests, imported npm packages missing from root `package.json`, missing lockfile, wildcard `*`/`latest` pins, built-in known advisory versions | Manifest AST/JSON & semver checks               |
| `tests`         | Zero test files in repository, untested API routes/services                                                                                                 | Tree test patterns & reverse dependency linkage |
| `documentation` | Missing README, missing Installation/Setup heading, `process.env.*` references without `.env.example`                                                       | GitHub README & static source scan              |
| `configuration` | Missing `.github/workflows/*.yml`, missing `.gitignore`                                                                                                     | Repository tree checks                          |
| `code-quality`  | TypeScript syntax diagnostics, oversized files (>450 lines or >50 KB), unreferenced source module candidates                                                | AST diagnostics & graph in-degree               |
| `security`      | Hardcoded secret token patterns (`ghp_`, `github_pat_`, `AKIA`, private keys)                                                                               | Line-level regex scan (values redacted)         |

## Reproducible Scoring & Safety

- Each category starts at `100` and deducts documented severity penalties (`critical: 30`, `high: 20`, `medium: 12`, `low: 5`, `info: 0`), floored at `0`.
- `overallScore` is the arithmetic mean across all 7 categories.
- Prior snapshots for the same repository are stored to calculate `beforeAfter` score deltas across commits.
- DevLens never edits repository files automatically; findings include inspectable `suggestedPatch` snippets and export to Markdown (`.md`) and JSON (`.json`).
