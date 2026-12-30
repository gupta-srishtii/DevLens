"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Search, ShieldCheck, Stethoscope } from "lucide-react";
import { AppShell } from "../navigation";
import { Button } from "../ui/button";
import { Panel } from "../ui/panel";
import { AnalysisFailure } from "../analysis-state";
import { repositorySchema } from "@/lib/repository";
import { downloadRevivalReport } from "@/lib/revival/reports";
import type { RevivalReport } from "@/lib/revival/types";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string; code: string; retryAt?: string }
  | { status: "success"; report: RevivalReport };

export function HealthWorkspace({ initialRepo = "" }: { initialRepo?: string }) {
  const [input, setInput] = useState(initialRepo);
  const [repo, setRepo] = useState(() => {
    const parsed = repositorySchema.safeParse(initialRepo);
    return parsed.success ? parsed.data.fullName : "";
  });
  const [formError, setFormError] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [state, setState] = useState<State>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  const [authConfigured, setAuthConfigured] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body && (body.authenticated || body.app?.configured)) setAuthConfigured(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!repo) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ status: "loading" });
    fetch(`/api/revival?repo=${encodeURIComponent(repo)}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) {
          setState({
            status: "error",
            message: body.error ?? "Repo Doctor diagnostics failed.",
            code: body.code ?? "UNKNOWN",
            retryAt: body.retryAt,
          });
        } else {
          setState({ status: "success", report: body as RevivalReport });
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setState({
          status: "error",
          message: "Could not reach Repo Doctor API.",
          code: "NETWORK_ERROR",
        });
      });
    return () => controller.abort();
  }, [repo, attempt]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = repositorySchema.safeParse(input);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Enter a valid GitHub repository.");
      return;
    }
    setFormError("");
    setRepo(parsed.data.fullName);
    window.history.replaceState(
      null,
      "",
      `/health?repo=${encodeURIComponent(parsed.data.fullName)}`,
    );
  }

  const findings =
    state.status === "success"
      ? state.report.findings.filter(
          (f) =>
            severityFilter === "all" ||
            f.severity === severityFilter ||
            f.status === severityFilter,
        )
      : [];

  return (
    <AppShell repository={repo || undefined}>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">REPO DOCTOR · HEALTH &amp; FAILURE CHECKER</p>
          <h1>
            Repository health &amp; fixes<span className="cyan-period">.</span>
          </h1>
        </div>
        <Stethoscope size={22} className="text-primary" />
      </div>

      <form className="lab-input-form" onSubmit={onSubmit}>
        <div>
          <label htmlFor="revival-repo">Check your repository (URL or owner/name)</label>
          <input
            id="revival-repo"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="owner/repository or https://github.com/owner/repo"
          />
        </div>
        <Button type="submit">
          <Search size={15} />
          Run Repo Doctor
        </Button>
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
      </form>

      {state.status === "idle" && (
        <Panel title="Check your repository before pushing" eyebrow="REPO DOCTOR">
          <p className="panel-description">
            Flags broken relative imports, missing or circular module edges, duplicate filenames,
            tracked .env / exposed secrets, missing .env.example, failing npm scripts, missing
            entrypoints, and vulnerable package ranges. Every finding shows the file path, why it
            matters, confidence, and step-by-step fixes — zero invented CVEs.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Button
              variant="outline"
              onClick={() => {
                setInput("vercel/ms");
                setRepo("vercel/ms");
              }}
            >
              Diagnose vercel/ms
            </Button>
            <Button variant="outline" asChild>
              <Link href="/demo">Explore Demo Studio</Link>
            </Button>
            {authConfigured && (
              <Button variant="ghost" asChild>
                <Link href="/auth">Inspect private repos</Link>
              </Button>
            )}
          </div>
        </Panel>
      )}

      {state.status === "loading" && (
        <div className="lab-loading" role="status">
          <h2>Running Repo Doctor diagnostics…</h2>
          <p>
            Auditing AST imports, cycles, entrypoints, tracked .env risks, scripts, and CI setup.
          </p>
        </div>
      )}

      {state.status === "error" && (
        <AnalysisFailure
          error={{ message: state.message, code: state.code, retryAt: state.retryAt }}
          retry={() => setAttempt((a) => a + 1)}
          showInput={false}
        />
      )}

      {state.status === "success" && (
        <>
          <div className="intel-toolbar">
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span className="lab-pill cyan">
                <ShieldCheck size={14} />
                Doctor Score: {state.report.overallScore}/100
              </span>
              <span className="lab-small">
                Commit {state.report.commitSha.slice(0, 8)} · {state.report.counts.confirmed}{" "}
                confirmed · {state.report.counts.potential} potential ·{" "}
                {state.report.counts.warning} warnings · {state.report.counts.suggestion}{" "}
                suggestions
              </span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadRevivalReport(state.report, "md")}
              >
                <Download size={14} />
                Export .md
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadRevivalReport(state.report, "json")}
              >
                <Download size={14} />
                Export .json
              </Button>
            </div>
          </div>

          <div className="revival-grid">
            {state.report.categoryScores.map((cat) => (
              <div className="revival-cat-card" key={cat.category}>
                <span className="eyebrow">{cat.label}</span>
                <strong>{cat.score}/100</strong>
                <small className="lab-small">
                  {cat.findingCount} finding(s) · {cat.methodology}
                </small>
              </div>
            ))}
          </div>

          <Panel
            title={`Findings (${findings.length})`}
            eyebrow="ACTIONABLE EVIDENCE"
            action={
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                aria-label="Filter findings by severity or status"
                style={{
                  border: "1px solid var(--dev-border)",
                  background: "var(--dev-bg)",
                  color: "var(--dev-text)",
                  borderRadius: 6,
                  padding: "6px 10px",
                  fontSize: 12,
                }}
              >
                <option value="all">All findings</option>
                <option value="confirmed">Confirmed errors</option>
                <option value="potential">Potential problems</option>
                <option value="warning">Warnings</option>
                <option value="suggestion">Suggestions</option>
                <option value="critical">Severity: Critical</option>
                <option value="high">Severity: High</option>
                <option value="medium">Severity: Medium</option>
              </select>
            }
          >
            {findings.length ? (
              <div style={{ display: "grid", gap: 12 }}>
                {findings.map((finding) => (
                  <article className="finding-card" key={finding.id}>
                    <div className="finding-head">
                      <span className={`sev-badge sev-${finding.severity}`}>
                        {finding.severity}
                      </span>
                      <span className="sev-badge">{finding.status}</span>
                      <span className="sev-badge">{finding.category}</span>
                      <strong>{finding.title}</strong>
                    </div>
                    <p className="lab-small" style={{ margin: 0 }}>
                      <strong>File path:</strong>{" "}
                      <code>
                        {finding.filePath}
                        {finding.line ? `:${finding.line}` : ""}
                      </code>{" "}
                      · Confidence: {finding.confidence} ({finding.detectionMethod})
                    </p>
                    <p style={{ margin: 0, fontSize: 13 }}>{finding.explanation}</p>
                    <p className="lab-small" style={{ margin: 0 }}>
                      <strong>Why it matters:</strong> {finding.impact}
                    </p>
                    <p className="lab-small" style={{ margin: 0 }}>
                      <strong>Evidence:</strong> {finding.evidence}
                    </p>
                    <p className="lab-small" style={{ margin: 0 }}>
                      <strong>Fix steps:</strong> {finding.recommendedFix}
                    </p>
                    {finding.suggestedPatch && (
                      <pre className="finding-patch">
                        <code>{finding.suggestedPatch}</code>
                      </pre>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="dev-empty-box">No findings matched the active filter.</div>
            )}
          </Panel>
        </>
      )}
    </AppShell>
  );
}
