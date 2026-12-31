"use client";
import { useState, useEffect, useRef, lazy, Suspense } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  BookOpen,
  ChevronDown,
  FolderTree,
  Lightbulb,
  LoaderCircle,
  Network,
  Stethoscope,
  Workflow,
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
import { BentoOverview } from "./explainer/bento-overview";
import { PacketStoryboard } from "./explainer/packet-storyboard";
import { ScrollyChapterDeck } from "./explainer/scrolly-chapters";
import { compact } from "@/lib/utils";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { buildStructuralFallbackSnapshot } from "@/lib/intelligence/fallback";
import type { RevivalReport } from "@/lib/revival/types";
import { downloadRevivalReport } from "@/lib/revival/reports";
import { Button } from "./ui/button";

// Lazy-load heavy React Flow, Mermaid, Advisor & Docs modules for fast initial paint
const ProjectFlowchart = dynamic(
  () => import("./diagrams/project-flowchart").then((m) => m.ProjectFlowchart),
  {
    ssr: false,
    loading: () => (
      <div className="flowchart-loading-strip" role="status">
        <LoaderCircle size={16} className="spin" />
        <span>Loading interactive node canvas &amp; sticky-note studio…</span>
      </div>
    ),
  },
);

const IntelligenceWorkspace = dynamic(
  () => import("./workspace/intelligence-workspace").then((m) => m.IntelligenceWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flowchart-loading-strip" role="status">
        <LoaderCircle size={16} className="spin" />
        <span>Loading 3-pane code intelligence &amp; Mermaid viewer…</span>
      </div>
    ),
  },
);

const AdvisorPanel = dynamic(() => import("./advisor/advisor-panel").then((m) => m.AdvisorPanel), {
  loading: () => (
    <div className="flowchart-loading-strip" role="status">
      <LoaderCircle size={16} className="spin" />
      <span>Generating improvement &amp; feature advisor…</span>
    </div>
  ),
});

const DocumentationPanel = lazy(() =>
  import("./documentation-panel").then((module) => ({ default: module.DocumentationPanel })),
);

const sections = [
  { value: "story", label: "Story & Canvas", icon: <Workflow /> },
  { value: "advisor", label: "Upgrade & Ideas", icon: <Lightbulb /> },
  { value: "doctor", label: "Repo Doctor", icon: <Stethoscope /> },
  { value: "files", label: "Code explorer", icon: <FolderTree /> },
  { value: "architecture", label: "Architecture & Diagrams", icon: <Network /> },
  { value: "docs", label: "Docs", icon: <BookOpen /> },
  { value: "telemetry", label: "Activity & Telemetry", icon: <Activity /> },
];

export function Dashboard({ fullName }: { fullName: string }) {
  const result = useAnalysis(fullName);
  const [section, setSection] = useState("story");
  const [mode, setMode] = useState<"easy" | "technical">("easy");
  const [selectedPath, setSelectedPath] = useState<string>("");

  const [branch, setBranch] = useState("");
  const [focus, setFocus] = useState("");
  const [includeAi, setIncludeAi] = useState(false);

  const [intel, setIntel] = useState<{
    status: "loading" | "ready" | "error";
    data: IntelligenceSnapshot | null;
    error: string;
    code?: string;
    retryAt?: string;
  }>({ status: "loading", data: null, error: "" });

  const [doctor, setDoctor] = useState<{
    status: "idle" | "loading" | "ready" | "error";
    report: RevivalReport | null;
    error: string;
  }>({ status: "idle", report: null, error: "" });
  const doctorFetchedForRef = useRef("");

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
            code: body.code,
            retryAt: body.retryAt,
          });
        } else {
          const snap = body as IntelligenceSnapshot;
          setIntel({ status: "ready", data: snap, error: "" });
          setSelectedPath(
            (prev) =>
              prev ||
              snap.entryPoints[0] ||
              snap.files.find((f) => f.status === "analyzed")?.path ||
              snap.files[0]?.path ||
              "",
          );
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

  // Load Repo Doctor diagnostics once per repo when entering Repo Doctor tab
  useEffect(() => {
    if (section !== "doctor" || doctorFetchedForRef.current === fullName) return;
    doctorFetchedForRef.current = fullName;
    const controller = new AbortController();
    let active = true;
    setDoctor({ status: "loading", report: null, error: "" });
    fetch(`/api/revival?repo=${encodeURIComponent(fullName)}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!active) return;
        if (!res.ok) {
          doctorFetchedForRef.current = "";
          setDoctor({
            status: "error",
            report: null,
            error: body.error ?? "Repo Doctor diagnostics failed.",
          });
        } else {
          setDoctor({ status: "ready", report: body as RevivalReport, error: "" });
        }
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof Error && err.name === "AbortError")) return;
        doctorFetchedForRef.current = "";
        setDoctor({ status: "error", report: null, error: "Could not reach Repo Doctor API." });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [section, fullName]);

  function handleInspectFile(path: string) {
    setSelectedPath(path);
    setSection("story");
  }

  const fallbackIntel =
    result.status === "success" && intel.status === "error" && !intel.data
      ? buildStructuralFallbackSnapshot(result.data, intel.error)
      : null;
  const activeIntel = intel.data ?? fallbackIntel;

  function formatResetHint(retryAt?: string) {
    if (!retryAt) return null;
    const d = new Date(retryAt);
    if (Number.isNaN(d.getTime())) return retryAt;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
  }

  const resetLabel = formatResetHint(intel.retryAt);
  const isRateLimit = intel.code === "RATE_LIMITED" || /rate limit/i.test(intel.error);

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

          {/* Demoted Raw GitHub Telemetry (Compact Collapsible Drawer) */}
          <details className="telemetry-drawer">
            <summary>
              <span>
                Raw GitHub Telemetry · {compact(result.data.repository.stargazers_count)} stars ·{" "}
                {compact(result.data.repository.forks_count)} forks ·{" "}
                {result.data.health.score ?? "—"} of 100 assessed points
              </span>
              <ChevronDown size={15} />
            </summary>
            <div className="telemetry-drawer-body">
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
                <strong>{result.data.health.score ?? "—"}</strong> of 100 Maintenance checklist
              </span>
              <span>
                <strong>{result.data.commits?.length ?? "—"}</strong> Sampled Commits (90d)
              </span>
              <span>
                <strong>{result.data.contributors?.length ?? "—"}</strong> Returned Contributors
              </span>
            </div>
          </details>

          <Tabs value={section} onValueChange={setSection} items={sections}>
            <TabsContent value="story">
              {intel.status === "loading" ? (
                <div className="flowchart-loading-strip" role="status">
                  <LoaderCircle size={16} className="spin" />
                  <span>Building Interactive Flow Diagrams, Vector Packet Relay &amp; Bento…</span>
                </div>
              ) : activeIntel ? (
                <>
                  {fallbackIntel && (
                    <div className="rate-limit-hint-bar" role="status">
                      <span>
                        <strong>
                          {isRateLimit
                            ? "GitHub AST rate limit reached"
                            : "Structural diagram fallback active"}
                        </strong>
                        {resetLabel ? ` · Resets around ${resetLabel}` : ""}
                        {" · "}
                        Showing cached/structural flow from root files &amp; README (configure
                        server <code>GITHUB_TOKEN</code> to raise API quota).
                      </span>
                    </div>
                  )}
                  <PacketStoryboard
                    stages={activeIntel.projectSummary.flowStages}
                    selectedFile={selectedPath}
                    onSelectFile={(p) => setSelectedPath(p)}
                  />
                  <ProjectFlowchart
                    snapshot={activeIntel}
                    mode={mode}
                    onModeChange={setMode}
                    selectedPath={selectedPath}
                    onSelectFile={(p) => setSelectedPath(p)}
                  />
                  <BentoOverview
                    analysis={result.data}
                    intelligence={activeIntel}
                    mode={mode}
                    onModeChange={setMode}
                    onSelectFile={(p) => setSelectedPath(p)}
                  />
                  <ScrollyChapterDeck
                    snapshot={activeIntel}
                    onSelectFile={(p) => setSelectedPath(p)}
                  />
                </>
              ) : (
                <>
                  <BentoOverview
                    analysis={result.data}
                    intelligence={null}
                    mode={mode}
                    onModeChange={setMode}
                    onSelectFile={(p) => setSelectedPath(p)}
                  />
                  <div className="warning-banner">
                    Deep AST flowchart unavailable ({intel.error}). Switch to Code explorer, Docs,
                    or Activity &amp; Telemetry tabs below.
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="advisor">
              {intel.data ? (
                <AdvisorPanel snapshot={intel.data} onSelectFile={handleInspectFile} />
              ) : (
                <div className="dev-empty-box">
                  {intel.status === "loading"
                    ? "Analyzing repository modules to generate upgrade advice…"
                    : `Advisor unavailable (${intel.error}). Structural diagram fallback remains active on Story & Canvas.`}
                </div>
              )}
            </TabsContent>

            <TabsContent value="doctor">
              {doctor.status === "loading" ? (
                <div className="flowchart-loading-strip" role="status">
                  <LoaderCircle size={16} className="spin" />
                  <span>
                    Running Repo Doctor checks (broken imports, circular deps, .env secrets,
                    scripts)…
                  </span>
                </div>
              ) : doctor.status === "error" ? (
                <div className="warning-banner">{doctor.error}</div>
              ) : doctor.report ? (
                <section
                  style={{ display: "grid", gap: 14 }}
                  aria-label="Repo Doctor inline diagnostics"
                >
                  <div className="intel-toolbar" style={{ marginBottom: 0 }}>
                    <div>
                      <strong>Repo Doctor Score: {doctor.report.overallScore}/100</strong>
                      <p className="lab-small" style={{ margin: 0 }}>
                        {doctor.report.counts.confirmed} confirmed ·{" "}
                        {doctor.report.counts.potential} potential · {doctor.report.counts.warning}{" "}
                        warnings · {doctor.report.counts.suggestion} suggestions
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadRevivalReport(doctor.report!, "md")}
                      >
                        Export .md
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadRevivalReport(doctor.report!, "json")}
                      >
                        Export .json
                      </Button>
                    </div>
                  </div>
                  <div style={{ display: "grid", gap: 10 }}>
                    {doctor.report.findings.map((finding) => (
                      <article className="finding-card" key={finding.id}>
                        <div className="finding-head">
                          <span className={`sev-badge sev-${finding.severity}`}>
                            {finding.severity}
                          </span>
                          <span className="sev-badge">{finding.category}</span>
                          <strong>{finding.title}</strong>
                        </div>
                        <p className="lab-small" style={{ margin: 0 }}>
                          <code>
                            {finding.filePath}
                            {finding.line ? `:${finding.line}` : ""}
                          </code>{" "}
                          · Confidence: {finding.confidence}
                        </p>
                        <p style={{ margin: 0, fontSize: 13 }}>{finding.explanation}</p>
                        <p className="lab-small" style={{ margin: 0 }}>
                          <strong>Why it matters:</strong> {finding.impact}
                        </p>
                        <p className="lab-small" style={{ margin: 0 }}>
                          <strong>Fix steps:</strong> {finding.recommendedFix}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}
            </TabsContent>

            <TabsContent value="files">
              <FileExplorer analysis={result.data} />
            </TabsContent>

            <TabsContent value="architecture">
              {activeIntel ? (
                <IntelligenceWorkspace
                  snapshot={activeIntel}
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

            <TabsContent value="docs">
              <Suspense fallback={<p role="status">Loading documentation viewer…</p>}>
                <DocumentationPanel analysis={result.data} />
              </Suspense>
            </TabsContent>

            <TabsContent value="telemetry">
              <div style={{ display: "grid", gap: 20 }}>
                <Overview analysis={result.data} />
                <ActivityChart analysis={result.data} expanded />
                <RecentCommits analysis={result.data} />
                <ContributorsPanel analysis={result.data} />
                <IssuesPanel analysis={result.data} />
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}
    </AppShell>
  );
}
