"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Braces,
  FileCode2,
  GitBranch,
  Layers3,
  Network,
  Route,
  Search,
  Sparkles,
  Workflow,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { CodeViewer } from "../shared/code-viewer";
import { WorkflowBar } from "../shared/workflow-bar";
import { Button } from "../ui/button";

const ReactFlowGraph = dynamic(
  () => import("../diagrams/react-flow-graph").then((m) => m.ReactFlowGraph),
  {
    ssr: false,
    loading: () => (
      <div className="flowchart-loading-strip" role="status">
        Loading interactive React Flow graph…
      </div>
    ),
  },
);

const MermaidViewer = dynamic(
  () => import("../diagrams/mermaid-viewer").then((m) => m.MermaidViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flowchart-loading-strip" role="status">
        Rendering Mermaid diagram engine…
      </div>
    ),
  },
);

type CenterTab =
  | "overview"
  | "architecture"
  | "dependencies"
  | "code-flow"
  | "file-explanations"
  | "api-relationships";

export function IntelligenceWorkspace({
  snapshot,
  onBranchChange,
  onFocusFile,
  onToggleAi,
}: {
  snapshot: IntelligenceSnapshot;
  onBranchChange?: (branch: string) => void;
  onFocusFile?: (path: string) => void;
  onToggleAi?: () => void;
}) {
  const [centerTab, setCenterTab] = useState<CenterTab>("overview");
  const [selectedPath, setSelectedPath] = useState<string>(
    () =>
      snapshot.entryPoints[0] ??
      snapshot.files.find((f) => f.status === "analyzed")?.path ??
      snapshot.files[0]?.path ??
      "",
  );
  const [fileQuery, setFileQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [leftWidth, setLeftWidth] = useState(260);
  const [rightWidth, setRightWidth] = useState(330);
  const [fileText, setFileText] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<"left" | "right" | null>(null);

  // Keyboard shortcuts: `/` focuses file filter, `[` / `]` switch tabs
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === "Escape") (e.target as HTMLElement).blur();
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Load raw syntax-highlighted preview on demand when a file is selected (skip for fixture demo)
  useEffect(() => {
    if (!selectedPath || snapshot.commitSha.startsWith("demo-fixture")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFileText(null);
      return;
    }
    let cancelled = false;
    setLoadingText(true);
    fetch(
      `/api/files?repo=${encodeURIComponent(snapshot.repository)}&path=${encodeURIComponent(selectedPath)}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setFileText(data.kind === "file" ? (data.text as string) : null);
          setLoadingText(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFileText(null);
          setLoadingText(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPath, snapshot.repository, snapshot.commitSha]);

  const filteredFiles = useMemo(() => {
    return snapshot.files
      .filter((f) => {
        const matchQuery = f.path.toLowerCase().includes(fileQuery.toLowerCase());
        const matchRole =
          roleFilter === "all" ||
          (roleFilter === "analyzed" ? f.status === "analyzed" : f.role === roleFilter);
        return matchQuery && matchRole;
      })
      .slice(0, 250);
  }, [snapshot.files, fileQuery, roleFilter]);

  const selectedFile =
    snapshot.files.find((f) => f.path === selectedPath) ?? snapshot.files[0] ?? null;

  const tabs: { id: CenterTab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <Layers3 size={14} /> },
    { id: "architecture", label: "Architecture", icon: <Network size={14} /> },
    { id: "dependencies", label: "Dependencies", icon: <Braces size={14} /> },
    { id: "code-flow", label: "Code flow", icon: <Workflow size={14} /> },
    { id: "file-explanations", label: "File explanations", icon: <FileCode2 size={14} /> },
    { id: "api-relationships", label: "API relationships", icon: <Route size={14} /> },
  ];

  return (
    <section aria-label="Repository intelligence workspace">
      <div className="intel-toolbar">
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <span className="lab-pill cyan">
            <GitBranch size={13} />
            {snapshot.commitSha.slice(0, 8)}
          </span>
          {onBranchChange && snapshot.branches.length > 0 && (
            <label className="intel-branch-select">
              <span>Branch</span>
              <select
                value={snapshot.branch}
                onChange={(e) => onBranchChange(e.target.value)}
                aria-label="Select branch"
              >
                {snapshot.branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                    {b.isDefault ? " (default)" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className="lab-small">
            {snapshot.coverage.analyzedFiles}/{snapshot.coverage.eligibleFiles} AST-parsed ·{" "}
            {snapshot.coverage.listedFiles} tree files
          </span>
        </div>

        <WorkflowBar
          fullName={snapshot.repository}
          branch={snapshot.branch}
          htmlUrl={snapshot.htmlUrl}
        />
      </div>

      <div
        ref={splitRef}
        className="intel-3pane"
        style={{
          gridTemplateColumns: `${leftWidth}px 10px minmax(0, 1fr) 10px ${rightWidth}px`,
        }}
        onPointerMove={(e) => {
          if (!dragging.current || !splitRef.current) return;
          const rect = splitRef.current.getBoundingClientRect();
          if (dragging.current === "left") {
            setLeftWidth(Math.max(200, Math.min(360, e.clientX - rect.left)));
          } else {
            setRightWidth(Math.max(260, Math.min(460, rect.right - e.clientX)));
          }
        }}
        onPointerUp={() => {
          dragging.current = null;
        }}
      >
        {/* LEFT PANE: File Tree & Filters */}
        <aside className="intel-pane" aria-label="Repository file explorer">
          <div className="intel-pane-header">
            <span>Files ({snapshot.files.length})</span>
            <kbd style={{ fontSize: 10, opacity: 0.7 }}>/</kbd>
          </div>
          <div
            style={{
              padding: 10,
              borderBottom: "1px solid var(--dev-border)",
              display: "grid",
              gap: 8,
            }}
          >
            <label className="rf-search" style={{ minWidth: 0 }}>
              <Search size={13} />
              <span className="sr-only">Filter repository files</span>
              <input
                ref={searchInputRef}
                value={fileQuery}
                onChange={(e) => setFileQuery(e.target.value)}
                placeholder="Search files (/)…"
              />
            </label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter files by role"
              style={{
                border: "1px solid var(--dev-border)",
                background: "var(--dev-bg)",
                color: "var(--dev-text)",
                borderRadius: 6,
                padding: "5px 8px",
                fontSize: 12,
              }}
            >
              <option value="all">All files</option>
              <option value="analyzed">Deeply analyzed</option>
              <option value="api-route">API routes</option>
              <option value="component">Components</option>
              <option value="service">Services</option>
              <option value="test">Tests</option>
            </select>
          </div>
          <div className="intel-file-list">
            {filteredFiles.map((file) => (
              <button
                key={file.path}
                onClick={() => setSelectedPath(file.path)}
                className={`intel-file-item ${file.path === selectedFile?.path ? "active" : ""}`}
                title={`${file.path} — ${file.reason}`}
              >
                <FileCode2 size={13} />
                <span
                  style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {file.path}
                </span>
                <span className="intel-file-role">{file.role}</span>
              </button>
            ))}
          </div>
        </aside>

        <div
          className="intel-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize file tree panel"
          tabIndex={0}
          onPointerDown={() => {
            dragging.current = "left";
          }}
        />

        {/* CENTER PANE: Architecture, Diagrams, Explanations */}
        <div className="intel-pane">
          <div className="intel-pane-header" style={{ flexWrap: "wrap", gap: 6 }}>
            <div className="mermaid-tabs" role="tablist" aria-label="Intelligence views">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={centerTab === t.id}
                  className={centerTab === t.id ? "active" : ""}
                  onClick={() => setCenterTab(t.id)}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
            <Link
              href={`/health?repo=${encodeURIComponent(snapshot.repository)}`}
              className="lab-source-link"
              style={{ marginBlock: 0 }}
            >
              Run Repo Doctor →
            </Link>
          </div>

          <div className="intel-center-body">
            {centerTab === "overview" && (
              <div style={{ display: "grid", gap: 16 }}>
                <div className="intel-card">
                  <h4>Architecture Summary</h4>
                  <p>{snapshot.architecture.summary}</p>
                  <p className="lab-small" style={{ marginTop: 8 }}>
                    {snapshot.architecture.confidenceNote}
                  </p>
                </div>

                <div className="revival-grid" style={{ marginBlock: 0 }}>
                  <div className="revival-cat-card">
                    <span className="eyebrow">FRAMEWORKS & STACK</span>
                    <strong>{snapshot.frameworks.length}</strong>
                    <small className="lab-small">
                      {snapshot.frameworks.map((f) => f.name).join(", ") || "None detected in root"}
                    </small>
                  </div>
                  <div className="revival-cat-card">
                    <span className="eyebrow">ENTRY POINTS</span>
                    <strong>{snapshot.entryPoints.length}</strong>
                    <small className="lab-small">
                      {snapshot.entryPoints.slice(0, 3).join(", ") || "None matched"}
                    </small>
                  </div>
                  <div className="revival-cat-card">
                    <span className="eyebrow">API ROUTES</span>
                    <strong>{snapshot.apiRoutes.length}</strong>
                    <small className="lab-small">
                      {snapshot.apiRoutes
                        .slice(0, 3)
                        .map((r) => `${r.method} ${r.path}`)
                        .join(", ") || "No static routes detected"}
                    </small>
                  </div>
                  <div className="revival-cat-card">
                    <span className="eyebrow">TEST SUITES</span>
                    <strong>{snapshot.testFiles.length}</strong>
                    <small className="lab-small">
                      {snapshot.lockfiles.length
                        ? `Lockfile: ${snapshot.lockfiles[0]}`
                        : "No lockfile detected"}
                    </small>
                  </div>
                </div>

                <div className="intel-card">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <h4>
                      <Sparkles size={12} style={{ display: "inline", marginRight: 5 }} />
                      AI Explanation Engine
                    </h4>
                    {onToggleAi && snapshot.aiExplanation.status === "unconfigured" && (
                      <Button variant="ghost" size="sm" onClick={onToggleAi}>
                        Retry AI
                      </Button>
                    )}
                  </div>
                  {snapshot.aiExplanation.status === "ready" ? (
                    <div style={{ display: "grid", gap: 10 }}>
                      <p>
                        <strong>Beginner summary:</strong> {snapshot.aiExplanation.beginnerSummary}
                      </p>
                      <p>
                        <strong>Technical summary:</strong>{" "}
                        {snapshot.aiExplanation.technicalSummary}
                      </p>
                      <p>
                        <strong>Citations:</strong>{" "}
                        {snapshot.aiExplanation.citations
                          .map((c) => `${c.path}${c.lineRange ? ` (${c.lineRange})` : ""}`)
                          .join(" · ")}
                      </p>
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: 6 }}>
                      <p>{snapshot.aiExplanation.reason}</p>
                      <p className="lab-small">{snapshot.aiExplanation.guidance}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {centerTab === "architecture" && (
              <ReactFlowGraph
                snapshot={snapshot}
                mode="architecture"
                selectedPath={selectedFile?.path ?? ""}
                onSelectFile={setSelectedPath}
              />
            )}

            {centerTab === "dependencies" && (
              <ReactFlowGraph
                snapshot={snapshot}
                mode="dependencies"
                selectedPath={selectedFile?.path ?? ""}
                onSelectFile={setSelectedPath}
              />
            )}

            {centerTab === "code-flow" && <MermaidViewer diagrams={snapshot.diagrams} />}

            {centerTab === "file-explanations" && (
              <div style={{ display: "grid", gap: 12 }}>
                {snapshot.files
                  .filter((f) => f.status === "analyzed")
                  .slice(0, 25)
                  .map((file) => (
                    <article key={file.path} className="intel-card">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <button
                          onClick={() => setSelectedPath(file.path)}
                          style={{
                            border: 0,
                            background: "none",
                            padding: 0,
                            color: "var(--dev-blue)",
                            font: "13px var(--font-mono)",
                            textAlign: "left",
                          }}
                        >
                          {file.path}
                        </button>
                        <span className="sev-badge">
                          {file.language} · {file.role}
                        </span>
                      </div>
                      <p style={{ marginBottom: 6 }}>{file.simpleExplanation}</p>
                      <p className="lab-small">{file.technicalExplanation}</p>
                    </article>
                  ))}
              </div>
            )}

            {centerTab === "api-relationships" && (
              <div style={{ display: "grid", gap: 12 }}>
                {snapshot.apiRoutes.length ? (
                  snapshot.apiRoutes.map((route) => {
                    const handlerFile = snapshot.files.find((f) => f.path === route.file);
                    return (
                      <div
                        key={`${route.method}-${route.path}-${route.line}`}
                        className="intel-card"
                      >
                        <h4>
                          {route.method} {route.path}
                        </h4>
                        <p>
                          Defined in{" "}
                          <button
                            onClick={() => setSelectedPath(route.file)}
                            style={{
                              border: 0,
                              background: "none",
                              padding: 0,
                              color: "var(--dev-blue)",
                              font: "12px var(--font-mono)",
                            }}
                          >
                            {route.file}:L{route.line}
                          </button>{" "}
                          ({route.framework}).
                        </p>
                        {handlerFile && (
                          <p className="lab-small" style={{ marginTop: 6 }}>
                            Calls local modules:{" "}
                            {handlerFile.imports
                              .filter((i) => i.target)
                              .map((i) => i.target)
                              .join(", ") || "None resolved"}
                          </p>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="dev-empty-box">
                    No static HTTP API route handlers were detected in the inspected files.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div
          className="intel-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize contextual details panel"
          tabIndex={0}
          onPointerDown={() => {
            dragging.current = "right";
          }}
        />

        {/* RIGHT PANE: Contextual Explanation, Symbols, Source Preview */}
        <aside className="intel-pane" aria-label="Selected file evidence">
          <div className="intel-pane-header">
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {selectedFile?.path ?? "Select a file"}
            </span>
          </div>
          <div className="intel-right-body">
            {selectedFile ? (
              <>
                <div className="intel-card">
                  <h4>Simple Explanation</h4>
                  <p>{selectedFile.simpleExplanation}</p>
                </div>

                <div className="intel-card">
                  <h4>Technical Metadata & Role</h4>
                  <p>{selectedFile.technicalExplanation}</p>
                  {selectedFile.status === "unavailable" && onFocusFile && (
                    <Button
                      variant="outline"
                      size="sm"
                      style={{ marginTop: 10 }}
                      onClick={() => onFocusFile(selectedFile.path)}
                    >
                      Prioritize this file in deep scan
                    </Button>
                  )}
                </div>

                {selectedFile.symbols.length > 0 && (
                  <div className="intel-card">
                    <h4>Functions, Classes & Symbols ({selectedFile.symbols.length})</h4>
                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: 16,
                        fontSize: 12,
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {selectedFile.symbols.slice(0, 15).map((sym) => (
                        <li key={`${sym.name}-${sym.line}`}>
                          {sym.exported ? "export " : ""}
                          {sym.kind} <strong>{sym.name}</strong> (L{sym.line})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="intel-card">
                  <h4>Dependencies & Dependents</h4>
                  <p className="lab-small">
                    <strong>Imports ({selectedFile.imports.length}):</strong>{" "}
                    {selectedFile.imports
                      .slice(0, 8)
                      .map((i) => i.target ?? i.specifier)
                      .join(", ") || "None"}
                  </p>
                  <p className="lab-small" style={{ marginTop: 6 }}>
                    <strong>Imported by ({selectedFile.importedBy.length}):</strong>{" "}
                    {selectedFile.importedBy.slice(0, 8).join(", ") || "None in parsed coverage"}
                  </p>
                  <p className="lab-small" style={{ marginTop: 6 }}>
                    <strong>Related tests:</strong>{" "}
                    {selectedFile.relatedTests.join(", ") || "None detected"}
                  </p>
                </div>

                {loadingText ? (
                  <p className="lab-small">Loading syntax-highlighted source…</p>
                ) : fileText !== null ? (
                  <CodeViewer path={selectedFile.path} text={fileText} />
                ) : null}
              </>
            ) : (
              <div className="dev-empty-box">Select a file from the left tree to inspect it.</div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
