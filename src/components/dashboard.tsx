"use client";
import { useState, useEffect, lazy, Suspense } from "react";
import {
  Activity,
  BookOpen,
  CircleDot,
  FolderTree,
  LayoutDashboard,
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

function LiveIntelligenceLoader({ fullName }: { fullName: string }) {
  const [branch, setBranch] = useState<string>("");
  const [focus, setFocus] = useState<string>("");
  const [includeAi, setIncludeAi] = useState(false);
  const [snapshot, setSnapshot] = useState<IntelligenceSnapshot | null>(null);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ repo: fullName });
    if (branch) params.set("branch", branch);
    if (focus) params.set("focus", focus);
    if (includeAi) params.set("ai", "1");

    fetch(`/api/intelligence?${params}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) setError(body.error ?? "Could not load repository architecture.");
        else setSnapshot(body as IntelligenceSnapshot);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Network error while loading architecture analysis.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [fullName, branch, focus, includeAi]);

  if (loading) {
    return (
      <div className="lab-loading" role="status">
        <h2>Building architecture & dependency intelligence…</h2>
        <p>
          Inspecting repository tree, manifests, AST symbols, and generating evidence-backed
          diagrams.
        </p>
      </div>
    );
  }
  if (error || !snapshot) {
    return (
      <div className="warning-banner" role="alert">
        {error || "Architecture analysis is unavailable for this repository."}
      </div>
    );
  }

  return (
    <IntelligenceWorkspace
      snapshot={snapshot}
      onBranchChange={(b) => setBranch(b)}
      onFocusFile={(p) => setFocus(p)}
      onToggleAi={() => setIncludeAi(true)}
    />
  );
}

export function Dashboard({ fullName }: { fullName: string }) {
  const result = useAnalysis(fullName);
  const [section, setSection] = useState("overview");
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
              <LiveIntelligenceLoader fullName={fullName} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </AppShell>
  );
}
