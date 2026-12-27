"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, Github, GitPullRequest, Play, Search } from "lucide-react";
import { AppShell } from "../navigation";
import { Button } from "../ui/button";
import { AnalysisFailure } from "../analysis-state";
import { impactRequestSchema } from "@/lib/impact/input";
import type { ImpactSnapshot } from "@/lib/impact/types";
import { LabWorkspace } from "./lab-workspace";

type RequestKey = { repository?: string; pullRequest?: string; focus?: string; attempt: number };
type State =
  | { status: "loading" }
  | { status: "error"; message: string; code: string; retryAt?: string }
  | { status: "success"; snapshot: ImpactSnapshot };

function LiveAnalysis({
  query,
  onFocus,
  onRetry,
}: {
  query: RequestKey;
  onFocus: (path: string) => void;
  onRetry: () => void;
}) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (query.repository) params.set("repo", query.repository);
    if (query.pullRequest) params.set("pr", query.pullRequest);
    if (query.focus) params.set("focus", query.focus);
    let active = true;
    fetch(`/api/impact?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!active) return;
        if (!response.ok)
          setState({
            status: "error",
            message: body.error ?? "Source analysis is unavailable.",
            code: body.code ?? "UNKNOWN",
            retryAt: body.retryAt,
          });
        else setState({ status: "success", snapshot: body as ImpactSnapshot });
      })
      .catch((error: unknown) => {
        if (active && !(error instanceof Error && error.name === "AbortError"))
          setState({
            status: "error",
            message:
              "Couldn't reach the source analysis service. Check your connection and try again.",
            code: "NETWORK_ERROR",
          });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [query]);
  if (state.status === "loading")
    return (
      <div className="lab-loading" role="status">
        <div className="lab-loading-icon">
          <FlaskConical size={24} />
        </div>
        <h2>Building an evidence trail.</h2>
        <p>
          Pinning the source snapshot, reading bounded JS/TS blobs, and parsing module references.
          Retrieval has a 25-second budget; partial results stay explicit.
        </p>
        <div className="lab-loading-grid">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </div>
    );
  if (state.status === "error")
    return (
      <AnalysisFailure
        error={{ message: state.message, code: state.code, retryAt: state.retryAt }}
        retry={onRetry}
        showInput={false}
      />
    );
  return <LabWorkspace snapshot={state.snapshot} onFocus={onFocus} initialSelected={query.focus} />;
}

export function ImpactLab({
  initialRepository = "",
  initialPr = "",
  demo,
}: {
  initialRepository?: string;
  initialPr?: string;
  demo?: ImpactSnapshot;
}) {
  const [repository, setRepository] = useState(initialRepository);
  const [pr, setPr] = useState(initialPr);
  const [error, setError] = useState("");
  const [query, setQuery] = useState<RequestKey | null>(() =>
    !demo &&
    impactRequestSchema.safeParse({
      repository: initialRepository || undefined,
      pullRequest: initialPr || undefined,
    }).success
      ? {
          repository: initialRepository || undefined,
          pullRequest: initialPr || undefined,
          attempt: 0,
        }
      : null,
  );
  function analyze(event: React.FormEvent) {
    event.preventDefault();
    const input = impactRequestSchema.safeParse({
      repository: repository || undefined,
      pullRequest: pr || undefined,
    });
    if (!input.success) {
      setError(input.error.issues[0]?.message ?? "Choose a public repository.");
      return;
    }
    setError("");
    setQuery({
      repository: input.data.ref.fullName,
      pullRequest: input.data.pr?.url,
      attempt: (query?.attempt ?? 0) + 1,
    });
    const params = new URLSearchParams({ repo: input.data.ref.fullName });
    if (input.data.pr) params.set("pr", input.data.pr.url);
    window.history.replaceState(null, "", `/lab?${params}`);
  }
  return (
    <AppShell repository={!demo ? query?.repository : undefined}>
      <div className="workspace-title lab-title">
        <div>
          <p className="eyebrow">DEVELOPER INTELLIGENCE / V2</p>
          <h1>
            Change Impact Lab<span className="cyan-period">.</span>
          </h1>
          <p>Understand the possible ripple effects of code changes before they merge.</p>
        </div>
        <div className="workspace-actions">
          {demo ? (
            <Button asChild variant="outline">
              <Link href="/lab">
                <Github />
                Use a real repository
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/lab/demo">
                <Play />
                Try guided demo
              </Link>
            </Button>
          )}
        </div>
      </div>
      {!demo && (
        <form className="lab-input-form" onSubmit={analyze}>
          <div>
            <label htmlFor="lab-repository">
              <Github size={14} />
              Public repository
            </label>
            <input
              id="lab-repository"
              value={repository}
              onChange={(event) => setRepository(event.target.value)}
              placeholder="owner/repository or GitHub URL"
              maxLength={300}
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={error ? "lab-input-error" : undefined}
            />
          </div>
          <div>
            <label htmlFor="lab-pr">
              <GitPullRequest size={14} />
              Pull-request URL <span>optional</span>
            </label>
            <input
              id="lab-pr"
              value={pr}
              onChange={(event) => setPr(event.target.value)}
              placeholder="https://github.com/owner/repo/pull/123"
              maxLength={400}
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={error ? "lab-input-error" : undefined}
            />
          </div>
          <Button type="submit">
            <Search />
            Build source graph
          </Button>
          {error && (
            <p id="lab-input-error" className="form-error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
      {demo ? (
        <LabWorkspace snapshot={demo} onFocus={() => {}} />
      ) : query ? (
        <LiveAnalysis
          key={JSON.stringify(query)}
          query={query}
          onFocus={(focus) => setQuery({ ...query, focus, attempt: query.attempt + 1 })}
          onRetry={() => setQuery({ ...query, attempt: query.attempt + 1 })}
        />
      ) : (
        <section className="lab-welcome">
          <div className="lab-welcome-visual" aria-hidden="true">
            <span>shared utility</span>
            <i />
            <span>feature module</span>
            <i />
            <span>candidate test</span>
          </div>
          <p className="eyebrow">BEFORE YOU CHANGE IT, UNDERSTAND WHAT CONNECTS TO IT</p>
          <h2>
            A source-backed map
            <br />
            of what might be affected.
          </h2>
          <p>
            Choose a public repository or paste a PR URL. Explore static import paths, find
            candidate tests, and inspect the evidence behind every connection.
          </p>
          <div className="lab-welcome-promises">
            <span>JavaScript + TypeScript</span>
            <span>Pinned source commits</span>
            <span>No code execution</span>
          </div>
          <Button variant="outline" asChild>
            <Link href="/lab/demo">
              <FlaskConical />
              Explore the labeled fixture demo
            </Link>
          </Button>
          <p className="lab-small">
            Cold analyses can use roughly 45 GitHub requests; PR context adds four. GitHub API
            limits apply. Only bounded source coverage is analyzed.
          </p>
        </section>
      )}
    </AppShell>
  );
}
