# Authentication & Security Architecture

## 1. Public vs. Private Trust Model

- **Public repositories:** Analyzed without login via GitHub REST API. All public endpoints (`/api/analyze`, `/api/files`, `/api/intelligence`, `/api/revival`, `/api/download`) explicitly reject `repository.private === true` unless a verified user session is present.
- **Private repositories:** Require an authenticated `devlens_session` cookie AND a server-side check (`verifyUserRepositoryAccess`) confirming the authenticated GitHub user can read that specific repository.

## 2. OAuth & PKCE Flow

1. `/api/auth/github` generates a cryptographically random `state` and PKCE `code_verifier` (`S256` challenge).
2. Both are stored in an AES-256-GCM encrypted `HttpOnly` cookie (`devlens_oauth_tx`) for 10 minutes.
3. `/api/auth/callback` performs constant-time `state` comparison, exchanges `code` + `code_verifier` server-side for the user's OAuth token, verifies user identity via `/user`, and sets an AES-256-GCM encrypted `HttpOnly`, `SameSite=Lax` cookie (`devlens_session`).

## 3. Token & Session Safeguards

- Tokens never enter browser `localStorage`, URLs, client props, logs, or exported reports.
- `next/headers` cookies are decrypted only inside `server-only` modules (`src/lib/auth/session.ts`).
- When a per-user token is passed to `github()`, Next.js fetch caching is automatically bypassed (`cache: "no-store"`) so one user's private response is never cached and served to another user.
- State-changing endpoints (`/api/auth/disconnect`, `/api/guardian/repos`, `/api/guardian/scan`) validate `x-csrf-token` using `timingSafeEqual`.
- `/api/auth/disconnect` revokes the OAuth token via GitHub's application token endpoint when configured and clears cookies.

## 4. Private Code & External AI

`generateAiExplanation()` explicitly blocks sending private repository metadata or file symbols to any external AI provider unless `allowPrivateAi === true` is explicitly passed by the user.

## 5. Webhook Security

- `/api/webhooks/github` verifies `X-Hub-Signature-256` using HMAC-SHA256 and `timingSafeEqual`.
- `X-GitHub-Delivery` IDs are persisted and checked to reject replayed deliveries.
- Only repositories explicitly enabled by an authorized maintainer/owner in Push Guardian are scanned.
