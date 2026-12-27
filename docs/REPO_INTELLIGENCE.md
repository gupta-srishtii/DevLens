# Repo Intelligence Engine

Implemented in `src/lib/intelligence/`.

## Discovery Pipeline (`github.ts` + `engine.ts`)

1. **Repository & Branch Resolution:** Validates `owner/repo` via Zod, confirms public access (or verifies user authorization for private repositories), lists branches, and resolves the target branch's commit SHA (`HEAD`).
2. **Commit-Pinned Tree:** Reads the recursive Git tree at the resolved commit SHA (capped at 2,000 entries and 4 MB response size).
3. **Manifest & Lockfile Parsing (`languages.ts`):** Parses `package.json`, `requirements.txt`, `pyproject.toml`, `go.mod`, and `Cargo.toml` safely without executing scripts, and detects lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock*`, etc.).
4. **AST Extraction (`languages.ts`):**
   - **TypeScript / JavaScript:** Uses the TypeScript compiler AST (`ts.createSourceFile` + memory-only `ts.createProgram`) to extract imports, re-exports, `require()`, dynamic `import()`, `import type`, functions, classes, React components, hooks, types, Next.js App Router HTTP methods, and Express/Fastify routes with exact line numbers.
   - **Python (`.py`):** Extracts relative/module imports, `def` / `async def`, `class`, and FastAPI/Flask route decorators.
   - **Unsupported languages:** Listed honestly with file metadata and explicit parser scope notice.
5. **Smart File Explanations (`explain.ts`):** Assigns a `FileRole` (`entrypoint`, `page`, `api-route`, `component`, `hook`, `service`, `lib`, `model`, `config`, `test`, etc.) and builds beginner-friendly + technical explanations solely from observed symbols, imports, reverse dependents, and related tests.
6. **Optional AI Layer (`src/lib/ai/explainer.ts`):** Provider-independent (`DEVLENS_AI_PROVIDER`, `DEVLENS_AI_API_KEY`, `DEVLENS_AI_MODEL`), Zod-validated, file-citation-verified, with zero-config deterministic fallback.
