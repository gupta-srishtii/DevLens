"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, GitPullRequest, Play, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { AppShell } from "../navigation";
import { Button } from "../ui/button";
import { Panel } from "../ui/panel";
import type { GuardianScanEvent, MonitoredRepoRecord } from "@/lib/storage/store";

type SessionPayload = {
  authenticated: boolean;
  csrfToken?: string;
  user?: { id: number; login: string };
  repositories?: {
    full_name: string;
    private: boolean;
    permissions?: { push?: boolean; admin?: boolean };
  }[];
};

export function GuardianWorkspace() {
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [monitored, setMonitored] = useState<MonitoredRepoRecord[]>([]);
  const [events, setEvents] = useState<GuardianScanEvent[]>([]);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const sRes = await fetch("/api/auth/session");
      const sData = (await sRes.json()) as SessionPayload;
      setSession(sData);
      if (sData.authenticated) {
        const gRes = await fetch("/api/guardian/repos");
        if (gRes.ok) {
          const gData = await gRes.json();
          setMonitored(gData.monitored ?? []);
          setEvents(gData.events ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then(async (sData: SessionPayload) => {
        if (!active) return;
        setSession(sData);
        if (sData.authenticated) {
          const gRes = await fetch("/api/guardian/repos");
          if (gRes.ok && active) {
            const gData = await gRes.json();
            setMonitored(gData.monitored ?? []);
            setEvents(gData.events ?? []);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function enableMonitoring(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.csrfToken || !selectedRepo) return;
    setStatusMsg("");
    const res = await fetch("/api/guardian/repos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": session.csrfToken,
      },
      body: JSON.stringify({ repository: selectedRepo }),
    });
    const body = await res.json();
    if (!res.ok) setStatusMsg(body.error ?? "Could not enable monitoring.");
    else {
      setStatusMsg(`Push Guardian enabled for ${selectedRepo}.`);
      await refresh();
    }
  }

  async function disableMonitoring(repoFullName: string) {
    if (!session?.csrfToken) return;
    const res = await fetch(`/api/guardian/repos?repo=${encodeURIComponent(repoFullName)}`, {
      method: "DELETE",
      headers: { "x-csrf-token": session.csrfToken },
    });
    if (res.ok) await refresh();
  }

  async function runManualScan(repoFullName: string) {
    if (!session?.csrfToken) return;
    setStatusMsg(`Scanning latest commit on ${repoFullName}…`);
    const res = await fetch("/api/guardian/scan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": session.csrfToken,
      },
      body: JSON.stringify({ repository: repoFullName }),
    });
    const body = await res.json();
    if (!res.ok) setStatusMsg(body.error ?? "Scan failed.");
    else {
      setStatusMsg(`Completed scan for ${repoFullName}.`);
      await refresh();
    }
  }

  return (
    <AppShell>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">CONTINUOUS REPOSITORY MONITORING</p>
          <h1>
            Push Guardian<span className="cyan-period">.</span>
          </h1>
        </div>
        <Bell size={22} className="text-primary" />
      </div>

      {loading ? (
        <p role="status" className="lab-small">
          Loading Guardian status…
        </p>
      ) : !session?.authenticated ? (
        <Panel title="Connect GitHub to enable Push Guardian" eyebrow="AUTHENTICATION REQUIRED">
          <p className="panel-description">
            Push Guardian monitors pushes and pull requests on repositories you own or maintain,
            verifies signed GitHub App webhooks, checks changed files for broken imports, secret
            leaks, and risky configs, and publishes optional Check Runs. Public analysis does not
            require login.
          </p>
          <Button asChild>
            <Link href="/auth">Go to GitHub Connection</Link>
          </Button>
        </Panel>
      ) : (
        <>
          <Panel
            title="Enable monitoring on a repository"
            eyebrow={`SIGNED IN AS ${session.user?.login}`}
          >
            <form
              onSubmit={enableMonitoring}
              className="lab-input-form"
              style={{ marginBottom: 12 }}
            >
              <div>
                <label htmlFor="guardian-repo">Repository (push/admin permission required)</label>
                <input
                  id="guardian-repo"
                  list="guardian-repo-options"
                  value={selectedRepo}
                  onChange={(e) => setSelectedRepo(e.target.value)}
                  placeholder="owner/repository"
                />
                <datalist id="guardian-repo-options">
                  {(session.repositories ?? []).map((r) => (
                    <option key={r.full_name} value={r.full_name} />
                  ))}
                </datalist>
              </div>
              <Button type="submit">
                <ShieldCheck size={15} />
                Enable Guardian
              </Button>
            </form>
            {statusMsg && <p className="lab-small">{statusMsg}</p>}
          </Panel>

          <Panel title={`Monitored repositories (${monitored.length})`} eyebrow="ACTIVE RULES">
            {monitored.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                {monitored.map((m) => (
                  <div className="finding-card" key={m.repoFullName}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                      }}
                    >
                      <strong>{m.repoFullName}</strong>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => runManualScan(m.repoFullName)}
                        >
                          <Play size={13} />
                          Scan head commit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => disableMonitoring(m.repoFullName)}
                        >
                          <Trash2 size={13} />
                          Disable
                        </Button>
                      </div>
                    </div>
                    <p className="lab-small" style={{ margin: 0 }}>
                      Enabled {new Date(m.enabledAt).toLocaleString()} · Webhook endpoint:{" "}
                      <code>/api/webhooks/github</code>
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dev-empty-box">
                No repositories are monitored yet. Select one of your repositories above to begin.
              </div>
            )}
          </Panel>

          <Panel title={`Recent push & PR findings (${events.length})`} eyebrow="ALERT HISTORY">
            {events.length ? (
              <div style={{ display: "grid", gap: 12 }}>
                {events.map((ev) => (
                  <article className="finding-card" key={ev.id}>
                    <div className="finding-head">
                      <span
                        className={`sev-badge ${ev.conclusion === "action_required" ? "sev-high" : "sev-info"}`}
                      >
                        {ev.conclusion}
                      </span>
                      <span className="sev-badge">
                        <GitPullRequest size={11} style={{ display: "inline", marginRight: 4 }} />
                        {ev.eventType}
                        {ev.prNumber ? ` #${ev.prNumber}` : ""}
                      </span>
                      <strong>{ev.repoFullName}</strong>
                      <code style={{ fontSize: 11 }}>{ev.commitSha.slice(0, 8)}</code>
                    </div>
                    <p style={{ margin: 0, fontSize: 13 }}>{ev.summary}</p>
                    {ev.findings.length > 0 && (
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12 }}>
                        {ev.findings.map((f, idx) => (
                          <li key={idx}>
                            <strong>
                              [{f.severity}/{f.status}]
                            </strong>{" "}
                            <code>
                              {f.filePath}
                              {f.line ? `:${f.line}` : ""}
                            </code>{" "}
                            — {f.evidence}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="dev-empty-box">
                <ShieldAlert size={16} style={{ display: "inline", marginRight: 6 }} />
                No push or pull request scan events recorded yet. Trigger a head commit scan or send
                a signed GitHub App webhook.
              </div>
            )}
          </Panel>
        </>
      )}
    </AppShell>
  );
}
