"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Github, Lock, LogOut, ShieldCheck } from "lucide-react";
import { AppShell } from "../navigation";
import { Button } from "../ui/button";
import { Panel } from "../ui/panel";

type AuthSessionResponse = {
  authenticated: boolean;
  csrfToken?: string;
  user?: { id: number; login: string; avatarUrl: string };
  app: {
    configured: boolean;
    appReady: boolean;
    slug: string;
    missingFields: string[];
    installUrl: string;
  };
  repositories: {
    id: number;
    full_name: string;
    private: boolean;
    default_branch: string;
    description: string | null;
  }[];
  installations: {
    id: number;
    account: { login: string; type: string };
    repository_selection: string;
  }[];
};

export function AuthWorkspace({ errorCode = "" }: { errorCode?: string }) {
  const [data, setData] = useState<AuthSessionResponse | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/auth/session");
    setData((await res.json()) as AuthSessionResponse);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((body) => {
        if (active) setData(body as AuthSessionResponse);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function disconnect() {
    if (!data?.csrfToken) return;
    setBusy(true);
    try {
      await fetch("/api/auth/disconnect", {
        method: "POST",
        headers: { "x-csrf-token": data.csrfToken },
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">GITHUB APP & PRIVATE REPOSITORY ACCESS</p>
          <h1>
            GitHub connection<span className="cyan-period">.</span>
          </h1>
        </div>
        <Lock size={22} className="text-primary" />
      </div>

      {errorCode && (
        <div className="warning-banner" role="alert">
          GitHub authentication did not complete ({errorCode}). Please try connecting again.
        </div>
      )}

      {!data ? (
        <p role="status" className="lab-small">
          Checking session status…
        </p>
      ) : data.authenticated ? (
        <>
          <Panel
            title={`Connected as ${data.user?.login}`}
            eyebrow="AUTHENTICATED SESSION"
            action={
              <Button variant="outline" size="sm" onClick={disconnect} disabled={busy}>
                <LogOut size={14} />
                Disconnect & revoke
              </Button>
            }
          >
            <p className="panel-description">
              Your OAuth token is encrypted inside an HttpOnly cookie on the server and is never
              exposed to browser storage or public endpoints.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button variant="outline" asChild>
                <a href={data.app.installUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={14} />
                  Manage GitHub App repository installations
                </a>
              </Button>
              <Button asChild>
                <Link href="/guardian">Open Push Guardian</Link>
              </Button>
            </div>
          </Panel>

          <Panel
            title={`Accessible repositories (${data.repositories.length})`}
            eyebrow="AUTHORIZED REPOSITORIES"
          >
            {data.repositories.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                {data.repositories.map((repo) => (
                  <div className="finding-card" key={repo.id}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <strong>{repo.full_name}</strong>
                        <span className="sev-badge">{repo.private ? "Private" : "Public"}</span>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/repo/${repo.full_name}`}>Intelligence</Link>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/health?repo=${encodeURIComponent(repo.full_name)}`}>
                            Revival
                          </Link>
                        </Button>
                      </div>
                    </div>
                    {repo.description && (
                      <p className="lab-small" style={{ margin: 0 }}>
                        {repo.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="dev-empty-box">
                No repositories returned for this account or installation yet.
              </div>
            )}
          </Panel>
        </>
      ) : (
        <Panel
          title="Connect your GitHub account"
          eyebrow="OPTIONAL FOR PUBLIC · REQUIRED FOR PRIVATE"
        >
          <p className="panel-description">
            Public repository analysis works without signing in. Connect a GitHub account to inspect
            your private repositories, run Repo Revival diagnostics on private code, and enable Push
            Guardian webhooks.
          </p>

          <div className="intel-card" style={{ marginBottom: 16 }}>
            <h4>Minimum Requested GitHub App Permissions</h4>
            <p className="lab-small">
              Metadata: Read · Contents: Read · Pull Requests: Read · Checks: Read & Write (only for
              Push Guardian) · Dependabot alerts: Read (optional). Contents write permission is NOT
              requested.
            </p>
          </div>

          {data.app.configured ? (
            <Button asChild>
              <a href="/api/auth/github?returnTo=/auth">
                <Github size={16} />
                Connect with GitHub (PKCE)
              </a>
            </Button>
          ) : (
            <div className="warning-banner">
              <ShieldCheck size={16} />
              <div>
                <strong>GitHub App OAuth credentials are not configured yet.</strong>
                <p className="lab-small" style={{ margin: "6px 0 0" }}>
                  Missing server environment variables:{" "}
                  <code>{data.app.missingFields.join(", ")}</code>. Follow{" "}
                  <code>docs/GITHUB_APP_SETUP.md</code> to register your GitHub App and add
                  credentials to <code>.env.local</code>.
                </p>
              </div>
            </div>
          )}
        </Panel>
      )}
    </AppShell>
  );
}
