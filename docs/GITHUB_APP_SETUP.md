# GitHub App Setup Guide

Public repository analysis in DevLens works **without** any GitHub App or login.  
To unlock **private repository inspection**, **Repo Revival on private code**, and **Push Guardian webhooks**, register a GitHub App and configure the server environment variables below.

## 1. Create a GitHub App

1. Open GitHub → **Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Set **GitHub App name** (e.g., `DevLens Local` or your production name) and **Homepage URL** (`http://127.0.0.1:3000` for local dev).
3. Set **Callback URL**:
   - Local: `http://127.0.0.1:3000/api/auth/callback`
   - Production: `https://<your-domain>/api/auth/callback`
4. Enable **Expire user authorization tokens** if desired; keep **Request user authorization (OAuth) during installation** checked.
5. Set **Webhook URL** (for Push Guardian):
   - Production: `https://<your-domain>/api/webhooks/github`
   - Set a strong **Webhook secret** and copy it to `GITHUB_WEBHOOK_SECRET`.

## 2. Minimum Repository Permissions

Configure **only** the minimum permissions required:

- **Metadata:** Read-only (mandatory)
- **Contents:** Read-only
- **Pull requests:** Read-only
- **Checks:** Read & write _(only if you want Push Guardian to publish Check Runs)_
- **Dependabot alerts:** Read-only _(optional)_

**Do NOT request Contents write permission.** DevLens never modifies repository files automatically.

Subscribe to webhook events:

- `Push`
- `Pull request`
- `Check suite` / `Check run` (optional)

## 3. Environment Variables (`.env.local`)

Generate a private key (`.pem`) from your GitHub App settings page and add these server-only variables:

```env
DEVLENS_SESSION_SECRET=replace-with-32-plus-random-bytes
GITHUB_APP_ID=123456
GITHUB_APP_SLUG=your-github-app-slug
GITHUB_APP_CLIENT_ID=Iv1.xxxxxxxxxxxxxxxx
GITHUB_APP_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"
GITHUB_WEBHOOK_SECRET=your-webhook-secret
```

Never prefix any of these variables with `NEXT_PUBLIC_`.
