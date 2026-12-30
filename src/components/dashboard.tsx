"use client";
import { useState, useEffect, lazy, Suspense } from "react";
import {
  Activity,
  BookOpen,
  CircleDot,
  FolderTree,
  LayoutDashboard,
  LoaderCircle,
  Network,
  Users,
} from "lucide-react";
import { useAnalysis } from "@/hooks/use-analysis";
import { AppShell } from "./navigation";
import { AnalysisFailure, AnalysisLoading } from "./analysis-state";
import { RepositoryHeader } from "./repository-header";
import { Tabs, TabsContent } from "./ui/tabs";
import { Overview } from "./overview";
import { ActivityChart, RecentCommits } from "./activity-chart";
import { ContributorsPanel } from "./contributors-panel";
import { FileExplorer } from "./file-explorer";
import { IssuesPanel } from "./issues-panel";
import { IntelligenceWorkspace } from "./workspace/intelligence-workspace";
import { ProjectOverviewCard } from "./workspace/project-overview-card";
import { ProjectFlowchart } from "./diagrams/project-flowchart";
import { compact } from "@/lib/utils";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";

const DocumentationPanel = lazy(() =>
  import("./documentation-panel").then((module) => ({ default: module.DocumentationPanel })),
);

const sections = [
  { value: "overview", label: "Overview", icon: <LayoutDashboard /> },
  { value: "activity", label: "Activity", icon: <Activity /> },
  { value: "contributors", label: "Contributors", icon: <Users /> },
  { value: "files", label: "Code explorer", icon: <FolderTree /> },
  { value: "docs", label: "Docs", icon: <BookOpen /> },
  { value: "issues", label: "Issues & PRs", icon: <CircleDot /> },
  { value: "intelligence", label: "Architecture & Diagrams", icon: <Network /> },
];

export function Dashboard({ fullName }: { fullName: string }) {
  const result = useAnalysis(fullName);
  const [section, setSection] = useState("overview");
  const [mode, setMode] = useState<"easy" | "technical">("easy");

  // Fetch deep project intelligence alongside V1 analysis for Explain-First + Flowchart
  const [branch, setBranch] = useState("");
  const [focus, setFocus] = useState("");
  const [includeAi, setIncludeAi] = useState(false);
  const [intel, setIntel] = useState<{
    status: "loading" | "ready" | "error";
    data: IntelligenceSnapshot | null;
    error: string;
  }>({ status: "loading", data: null, error: "" });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const params = new URLSearchParams({ repo: fullName });
    if (branch) params.set("branch", branch);
    if (focus) params.set("focus", focus);
    if (includeAi) params.set("ai", "1");

    fetch(`/api/intelligence?${params}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!active) return;
        if (!res.ok) {
          setIntel({
            status: "error",
            data: null,
            error: body.error ?? "Deep code flowchart unavailable.",
          });
        } else {
          setIntel({ status: "ready", data: body as IntelligenceSnapshot, error: "" });
        }
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        setIntel({
          status: "error",
          data: null,
          error: "Could not reach intelligence endpoint.",
        });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [fullName, branch, focus, includeAi]);

  return (
    <AppShell repository={fullName}>
      {result.status === "loading" ? (
        <AnalysisLoading fullName={fullName} />
      ) : result.status === "error" ? (
        <AnalysisFailure error={result.error} retry={result.retry} />
      ) : (
        <>
          <RepositoryHeader analysis={result.data} />
          {result.data.warnings.length > 0 && (
            <details className="warning-banner" open>
              <summary>Some sources are unavailable. This is a partial analysis.</summary>
              <ul>
                {result.data.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </details>
          )}

          {/* PRIMARY VIEW: EXPLAIN THE PROJECT FIRST */}
          <ProjectOverviewCard
            analysis={result.data}
            intelligence={intel.data}
            mode={mode}
            onModeChange={setMode}
          />

          {intel.status === "loading" ? (
            <div className="flowchart-loading-strip" role="status">
              <LoaderCircle size={16} className="spin" />
              <span>Building interactive execution flowchart &amp; AST module map…</span>
            </div>
          ) : intel.data ? (
            <ProjectFlowchart snapshot={intel.data} mode={mode} onModeChange={setMode} />
          ) : (
            <div className="warning-banner">
              Deep AST flowchart unavailable ({intel.error}). Showing repository overview, file
              explorer, and documentation below.
            </div>
          )}

          {/* COMPACT SECONDARY STATS STRIP (BELOW THE FOLD) */}
          <div className="secondary-stats-strip" aria-label="Secondary repository metrics">
            <span>
              <strong>{compact(result.data.repository.stargazers_count)}</strong> Stars
            </span>
            <span>
              <strong>{compact(result.data.repository.forks_count)}</strong> Forks
            </span>
            <span>
              <strong>{compact(result.data.repository.open_issues_count)}</strong> Open Issues/PRs
            </span>
            <span>
              <strong>{result.data.health.score ?? "—"}</strong>/100 Maintenance
            </span>
            <span>
              <strong>{result.data.commits?.length ?? "—"}</strong> Sampled Commits
            </span>
            <span>
              <strong>{result.data.contributors?.length ?? "—"}</strong> Contributors
            </span>
          </div>

          <Tabs value={section} onValueChange={setSection} items={sections}>
            <TabsContent value="overview">
              <Overview analysis={result.data} />
            </TabsContent>
            <TabsContent value="activity">
              <ActivityChart analysis={result.data} expanded />
              <RecentCommits analysis={result.data} />
            </TabsContent>
            <TabsContent value="contributors">
              <ContributorsPanel analysis={result.data} />
            </TabsContent>
            <TabsContent value="files">
              <FileExplorer analysis={result.data} />
            </TabsContent>
            <TabsContent value="docs">
              <Suspense fallback={<p role="status">Loading documentation viewer…</p>}>
                <DocumentationPanel analysis={result.data} />
              </Suspense>
            </TabsContent>
            <TabsContent value="issues">
              <IssuesPanel analysis={result.data} />
            </TabsContent>
            <TabsContent value="intelligence">
              {intel.data ? (
                <IntelligenceWorkspace
                  snapshot={intel.data}
                  onBranchChange={(b) => setBranch(b)}
                  onFocusFile={(p) => setFocus(p)}
                  onToggleAi={() => setIncludeAi(true)}
                />
              ) : (
                <div className="dev-empty-box">
                  {intel.status === "loading"
                    ? "Loading 3-pane intelligence workspace…"
                    : intel.error}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </AppShell>
  );
}
