# Push Guardian

Implemented in `src/lib/guardian/`, `/api/guardian/*`, `/api/webhooks/github`, and `/guardian`.

## Workflow

1. **Opt-In Monitoring:** An authenticated GitHub user with push/admin permission enables Push Guardian on a repository via `POST /api/guardian/repos` (protected by CSRF token and server-side repository permission check).
2. **Signed Webhook Ingestion (`/api/webhooks/github`):**
   - Verifies `X-Hub-Signature-256` HMAC-SHA256 signature against `GITHUB_WEBHOOK_SECRET`.
   - Deduplicates `X-GitHub-Delivery` IDs to prevent replay attacks.
   - Ignores repositories not explicitly enabled in Push Guardian.
3. **Safe Changed-File Static Scan (`scanner.ts`):**
   - Secret leak detection (`ghp_`, `github_pat_`, `AKIA`, private key headers) -> `confirmed` / `critical`
   - Broken relative imports in changed TS/JS files -> `confirmed` / `high`
   - `package.json` modified without lockfile update -> `warning` / `medium`
   - Risky workflow triggers (`pull_request_target`, `curl | sh`) or disabled TypeScript `strict: false` -> `potential` / `warning`
4. **GitHub Check Run Publishing:** When full GitHub App credentials (`GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`) and installation ID are configured, publishes a `DevLens Push Guardian` Check Run (`success`, `neutral`, or `action_required`) back to the PR/commit without modifying code or merging.
5. **Manual Head Scan:** Authenticated maintainers can also trigger a head commit scan on demand from `/guardian`.
