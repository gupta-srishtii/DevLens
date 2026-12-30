"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { FileCode2, GitBranch, RotateCcw, Workflow } from "lucide-react";
import type { FileIntelligence, IntelligenceSnapshot } from "@/lib/intelligence/types";
import { Button } from "../ui/button";
import { CodeViewer } from "../workspace/code-viewer";

const LAYER_COLORS: Record<string, { label: string; color: string; cls: string }> = {
  frontend: { label: "Frontend / UI", color: "#56d4dd", cls: "flow-cyan" },
  api: { label: "API / Backend", color: "#58a6ff", cls: "flow-blue" },
  services: { label: "Services / Logic", color: "#3fb950", cls: "flow-emerald" },
  data: { label: "Data / Storage", color: "#d29922", cls: "flow-amber" },
  external: { label: "External / Auth / Tests", color: "#a371f7", cls: "flow-violet" },
};

function roleToLayerColor(role: FileIntelligence["role"]) {
  if (role === "page" || role === "component" || role === "hook" || role === "style") {
    return LAYER_COLORS.frontend!;
  }
  if (role === "api-route" || role === "entrypoint") return LAYER_COLORS.api!;
  if (role === "service" || role === "lib") return LAYER_COLORS.services!;
  if (role === "model" || role === "manifest" || role === "config") return LAYER_COLORS.data!;
  return LAYER_COLORS.external!;
}

export function ProjectFlowchart({
  snapshot,
  mode,
  onModeChange,
}: {
  snapshot: IntelligenceSnapshot;
  mode: "easy" | "technical";
  onModeChange: (mode: "easy" | "technical") => void;
}) {
  const [selectedStageId, setSelectedStageId] = useState<string>(
    () => snapshot.projectSummary.flowStages[0]?.id ?? "",
  );
  const [selectedPath, setSelectedPath] = useState<string>(
    () =>
      snapshot.entryPoints[0] ??
      snapshot.files.find((f) => f.status === "analyzed")?.path ??
      snapshot.files[0]?.path ??
      "",
  );
  const [flowKey, setFlowKey] = useState(0);
  const [fileCode, setFileCode] = useState<string | null>(null);
  const [loadingCode, setLoadingCode] = useState(false);

  useEffect(() => {
    if (!selectedPath || snapshot.commitSha.startsWith("demo-fixture")) {
      return;
    }
    const controller = new AbortController();
    let active = true;
    fetch(
      `/api/files?repo=${encodeURIComponent(snapshot.repository)}&path=${encodeURIComponent(selectedPath)}`,
      { signal: controller.signal },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) {
          setFileCode(data?.kind === "file" ? (data.text as string) : null);
          setLoadingCode(false);
        }
      })
      .catch(() => {
        if (active) {
          setFileCode(null);
          setLoadingCode(false);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedPath, snapshot.repository, snapshot.commitSha]);

  const { nodes, edges } = useMemo<{ nodes: Node[]; edges: Edge[] }>(() => {
    if (mode === "easy") {
      const stages = snapshot.projectSummary.flowStages;
      const easyNodes: Node[] = stages.map((stage, idx) => {
        const theme = LAYER_COLORS[stage.layer] ?? LAYER_COLORS.services!;
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        return {
          id: stage.id,
          position: { x: col * 265 + 20, y: row * 165 + 25 },
          data: {
            label: (
              <div className="rf-node-card">
                <span className="rf-node-tag" style={{ color: theme.color }}>
                  {theme.label.toUpperCase()}
                </span>
                <strong>{stage.title}</strong>
                <small>{stage.subtitle}</small>
                {stage.files[0] && (
                  <small style={{ color: theme.color, marginTop: 2 }}>{stage.files[0]}</small>
                )}
              </div>
            ),
          },
          className: `rf-custom-node ${theme.cls} ${selectedStageId === stage.id ? "selected" : ""}`,
        };
      });

      const easyEdges: Edge[] = stages.slice(0, -1).map((stage, idx) => {
        const next = stages[idx + 1]!;
        const theme = LAYER_COLORS[stage.layer] ?? LAYER_COLORS.api!;
        return {
          id: `e-${stage.id}-${next.id}`,
          source: stage.id,
          target: next.id,
          animated: true,
          markerEnd: { type: MarkerType.ArrowClosed, color: theme.color },
          style: { stroke: theme.color, strokeWidth: 2 },
        };
      });

      return { nodes: easyNodes, edges: easyEdges };
    }

    // Technical architecture mode: actual AST-analyzed module nodes and import edges
    const analyzed = snapshot.files.filter((f) => f.status === "analyzed").slice(0, 24);
    const visibleSet = new Set(analyzed.map((f) => f.path));

    const techNodes: Node[] = analyzed.map((file, idx) => {
      const theme = roleToLayerColor(file.role);
      return {
        id: file.path,
        position: { x: (idx % 4) * 245 + 20, y: Math.floor(idx / 4) * 128 + 20 },
        data: {
          label: (
            <div className="rf-node-card">
              <span className="rf-node-tag" style={{ color: theme.color }}>
                {file.role.toUpperCase()}
              </span>
              <strong>{file.path.split("/").pop()}</strong>
              <small>{file.path}</small>
            </div>
          ),
        },
        className: `rf-custom-node ${theme.cls} ${selectedPath === file.path ? "selected" : ""}`,
      };
    });

    const techEdges: Edge[] = snapshot.edges
      .filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to))
      .map((e, idx) => ({
        id: `t-${e.from}-${e.to}-${idx}`,
        source: e.from,
        target: e.to,
        animated: !e.typeOnly && (e.from === selectedPath || e.to === selectedPath),
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          stroke: e.from === selectedPath || e.to === selectedPath ? "#56d4dd" : "#4b5d78",
          strokeDasharray: e.typeOnly ? "5 5" : undefined,
          strokeWidth: e.from === selectedPath || e.to === selectedPath ? 2.1 : 1.25,
        },
      }));

    return { nodes: techNodes, edges: techEdges };
  }, [snapshot, mode, selectedStageId, selectedPath]);

  const activeStage = snapshot.projectSummary.flowStages.find((s) => s.id === selectedStageId);
  const activeFile = snapshot.files.find((f) => f.path === selectedPath) ?? snapshot.files[0];

  function selectFile(path: string) {
    if (path !== selectedPath && !snapshot.commitSha.startsWith("demo-fixture")) {
      setLoadingCode(true);
    }
    setSelectedPath(path);
  }

  return (
    <section
      className="flowchart-section"
      aria-label="Interactive architecture and execution flowchart"
    >
      <div className="flowchart-head">
        <div>
          <p className="eyebrow">INTERACTIVE EXECUTION &amp; ARCHITECTURE FLOW</p>
          <h2>How this repository runs</h2>
        </div>

        <div className="flowchart-controls">
          <div className="mode-toggle" role="group" aria-label="Flowchart view mode">
            <button
              type="button"
              aria-pressed={mode === "easy"}
              onClick={() => onModeChange("easy")}
            >
              <Workflow size={13} />
              Easy Flowchart
            </button>
            <button
              type="button"
              aria-pressed={mode === "technical"}
              onClick={() => onModeChange("technical")}
            >
              <GitBranch size={13} />
              Technical Architecture
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFlowKey((k) => k + 1)}
            aria-label="Reset flowchart view"
          >
            <RotateCcw size={13} />
            Reset view
          </Button>
        </div>
      </div>

      <div className="flow-legend" aria-label="Layer color legend">
        {Object.entries(LAYER_COLORS).map(([key, item]) => (
          <span key={key} className="flow-legend-item">
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>

      <div className="flowchart-grid">
        <div className="rf-canvas" style={{ height: 470 }}>
          <ReactFlow
            key={`${mode}-${flowKey}`}
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_, node) => {
              if (mode === "easy") {
                setSelectedStageId(node.id);
                const stage = snapshot.projectSummary.flowStages.find((s) => s.id === node.id);
                if (stage?.files[0]) selectFile(stage.files[0]);
              } else {
                selectFile(node.id);
              }
            }}
          >
            <Background gap={18} size={1} />
            <Controls />
            {mode === "technical" && <MiniMap pannable zoomable />}
          </ReactFlow>
        </div>

        <aside className="flow-inspector" aria-label="Selected flowchart node evidence">
          {mode === "easy" && activeStage && (
            <div className="intel-card">
              <h4>{activeStage.title}</h4>
              <p>{activeStage.summary}</p>
              {activeStage.files.length > 0 && (
                <div className="rf-expanded-files" style={{ marginTop: 10 }}>
                  {activeStage.files.map((filePath) => (
                    <button
                      key={filePath}
                      type="button"
                      className={`rf-file-chip ${selectedPath === filePath ? "active" : ""}`}
                      onClick={() => selectFile(filePath)}
                    >
                      <FileCode2 size={12} />
                      {filePath}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeFile ? (
            <div className="intel-card">
              <h4>
                {mode === "easy" ? "Plain-English File Guide" : "Technical File Evidence"} ·{" "}
                {activeFile.path}
              </h4>
              <p>
                {mode === "easy" ? activeFile.simpleExplanation : activeFile.technicalExplanation}
              </p>
              {activeFile.symbols.length > 0 && (
                <p className="lab-small" style={{ marginTop: 8 }}>
                  <strong>Symbols:</strong>{" "}
                  {activeFile.symbols
                    .slice(0, 5)
                    .map((s) => `${s.name} (L${s.line})`)
                    .join(", ")}
                </p>
              )}
              <p className="lab-small" style={{ marginTop: 6 }}>
                <strong>Imports:</strong>{" "}
                {activeFile.imports
                  .filter((i) => i.target)
                  .slice(0, 4)
                  .map((i) => i.target)
                  .join(", ") || "None"}
              </p>
            </div>
          ) : (
            <div className="dev-empty-box">
              Click any node in the flowchart to inspect its files and source evidence.
            </div>
          )}

          {loadingCode ? (
            <p className="lab-small" role="status">
              Loading file preview…
            </p>
          ) : fileCode !== null && activeFile ? (
            <CodeViewer path={activeFile.path} text={fileCode} />
          ) : null}
        </aside>
      </div>
    </section>
  );
}
