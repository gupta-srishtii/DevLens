"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Download,
  FileCode2,
  GitBranch,
  Image as ImageIcon,
  Palette,
  Route,
  RotateCcw,
  StickyNote,
  Trash2,
  Workflow,
} from "lucide-react";
import type { FileIntelligence, IntelligenceSnapshot } from "@/lib/intelligence/types";
import { downloadText } from "@/lib/reports";
import {
  buildCanvasSvg,
  exportCanvasAsPng,
  nodesToExportItems,
} from "@/lib/diagrams/export-canvas";
import { Button } from "../ui/button";
import { CodeViewer } from "../shared/code-viewer";
import { useTheme } from "../theme-provider";

const LAYER_COLORS: Record<
  string,
  { label: string; color: string; exportHex: string; cls: string }
> = {
  frontend: {
    label: "Frontend / UI",
    color: "var(--dev-cyan)",
    exportHex: "#0284C7",
    cls: "flow-cyan",
  },
  api: {
    label: "API / Backend",
    color: "var(--dev-blue)",
    exportHex: "#2563EB",
    cls: "flow-blue",
  },
  services: {
    label: "Services / Logic",
    color: "var(--dev-green)",
    exportHex: "#047857",
    cls: "flow-emerald",
  },
  data: {
    label: "Data / Storage",
    color: "var(--dev-coral)",
    exportHex: "#C2410C",
    cls: "flow-amber",
  },
  external: {
    label: "Auth / Tests / Output",
    color: "var(--dev-violet)",
    exportHex: "#7C3AED",
    cls: "flow-violet",
  },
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

function StudioModuleNode({ data }: NodeProps) {
  const tag = String(data.tag ?? "MODULE");
  const title = String(data.title ?? "");
  const subtitle = String(data.subtitle ?? "");
  const fileRef = data.fileRef ? String(data.fileRef) : "";
  const color = String(data.color ?? "#2563EB");
  const isLearning = Boolean(data.isLearning);

  return (
    <div className="rf-node-card">
      <Handle type="target" position={Position.Left} />
      <Handle type="target" position={Position.Top} id="top" />
      <span className="rf-node-tag" style={{ color }}>
        {tag}
        {isLearning ? " · ★ PATH" : ""}
      </span>
      <strong>{title}</strong>
      <small>{subtitle}</small>
      {fileRef && <small style={{ color, marginTop: 2 }}>{fileRef}</small>}
      <Handle type="source" position={Position.Right} />
      <Handle type="source" position={Position.Bottom} id="bottom" />
    </div>
  );
}

type StickyColor = "amber" | "mint" | "blue" | "violet";

function StickyNoteNode({ id, data }: NodeProps) {
  const color = (data.color as StickyColor) ?? "amber";
  const text = String(data.text ?? "");
  const onUpdate = data.onUpdate as
    ((id: string, text: string, color?: StickyColor) => void) | undefined;
  const onDelete = data.onDelete as ((id: string) => void) | undefined;
  const nextColor: Record<StickyColor, StickyColor> = {
    amber: "mint",
    mint: "blue",
    blue: "violet",
    violet: "amber",
  };

  return (
    <div className={`sticky-note-node note-${color}`} onClick={(e) => e.stopPropagation()}>
      <Handle type="target" position={Position.Left} />
      <div className="sticky-note-head">
        <span>STICKY NOTE</span>
        <div style={{ display: "inline-flex", gap: 4 }}>
          <button
            type="button"
            aria-label="Cycle sticky note color"
            onClick={() => onUpdate?.(id, text, nextColor[color])}
            style={{ border: 0, background: "transparent", padding: 2 }}
          >
            <Palette size={12} />
          </button>
          <button
            type="button"
            aria-label="Delete sticky note"
            onClick={() => onDelete?.(id)}
            style={{ border: 0, background: "transparent", padding: 2 }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <textarea
        value={text}
        aria-label="Sticky note text"
        onChange={(e) => onUpdate?.(id, e.target.value)}
        placeholder="Jot down module notes or questions…"
      />
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const NODE_TYPES = {
  studioNode: StudioModuleNode,
  stickyNote: StickyNoteNode,
};

function buildInitialGraph(
  snapshot: IntelligenceSnapshot,
  mode: "easy" | "technical",
  selectedStageId: string,
  selectedPath: string,
  traceLearning: boolean,
): { nodes: Node[]; edges: Edge[] } {
  const learningOrder = new Map(
    snapshot.projectSummary.startReadingHere.map((s, idx) => [s.path, idx + 1]),
  );

  if (mode === "easy") {
    const stages = snapshot.projectSummary.flowStages;
    const easyNodes: Node[] = stages.map((stage, idx) => {
      const theme = LAYER_COLORS[stage.layer] ?? LAYER_COLORS.services!;
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const stepNum = stage.files.map((f) => learningOrder.get(f)).find(Boolean);
      const isLearning = Boolean(traceLearning && stepNum);
      return {
        id: stage.id,
        type: "studioNode",
        position: { x: col * 265 + 24, y: row * 175 + 24 },
        data: {
          tag: stepNum
            ? `TRACE #${stepNum} · ${theme.label.toUpperCase()}`
            : theme.label.toUpperCase(),
          title: stage.title,
          subtitle: stage.subtitle,
          fileRef: stage.files[0] ?? "",
          color: isLearning ? "var(--dev-violet)" : theme.color,
          exportColor: isLearning ? "#7C3AED" : theme.exportHex,
          isLearning,
        },
        style: traceLearning && !stepNum ? { opacity: 0.45 } : undefined,
        className: `rf-custom-node ${theme.cls} ${selectedStageId === stage.id ? "selected" : ""} ${isLearning ? "learning-active" : ""}`,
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
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: traceLearning ? "#8B5CF6" : theme.exportHex,
        },
        style: {
          stroke: traceLearning ? "#8B5CF6" : theme.exportHex,
          strokeWidth: traceLearning ? 2.8 : 2.2,
        },
      };
    });

    return { nodes: easyNodes, edges: easyEdges };
  }

  const analyzed = snapshot.files.filter((f) => f.status === "analyzed").slice(0, 24);
  const visibleSet = new Set(analyzed.map((f) => f.path));

  const techNodes: Node[] = analyzed.map((file, idx) => {
    const theme = roleToLayerColor(file.role);
    const stepNum = learningOrder.get(file.path);
    const isLearning = Boolean(traceLearning && stepNum);
    return {
      id: file.path,
      type: "studioNode",
      position: { x: (idx % 4) * 245 + 20, y: Math.floor(idx / 4) * 145 + 20 },
      data: {
        tag: stepNum ? `TRACE #${stepNum} · ${file.role.toUpperCase()}` : file.role.toUpperCase(),
        title: file.path.split("/").pop() ?? file.path,
        subtitle: file.path,
        color: isLearning ? "var(--dev-violet)" : theme.color,
        exportColor: isLearning ? "#7C3AED" : theme.exportHex,
        isLearning,
      },
      style: traceLearning && !stepNum ? { opacity: 0.4 } : undefined,
      className: `rf-custom-node ${theme.cls} ${selectedPath === file.path ? "selected" : ""} ${isLearning ? "learning-active" : ""}`,
    };
  });

  const techEdges: Edge[] = snapshot.edges
    .filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to))
    .map((e, idx) => {
      const isLearningEdge =
        traceLearning && (learningOrder.has(e.from) || learningOrder.has(e.to));
      const isActive = e.from === selectedPath || e.to === selectedPath;
      return {
        id: `t-${e.from}-${e.to}-${idx}`,
        source: e.from,
        target: e.to,
        animated: !e.typeOnly && (isActive || isLearningEdge),
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          stroke: isLearningEdge ? "#6D28D9" : isActive ? "#2563EB" : "#64748B",
          strokeDasharray: e.typeOnly ? "5 5" : undefined,
          strokeWidth: isLearningEdge || isActive ? 2.4 : 1.4,
          opacity: traceLearning && !isLearningEdge ? 0.28 : 1,
        },
      };
    });

  return { nodes: techNodes, edges: techEdges };
}

export function ProjectFlowchart({
  snapshot,
  mode,
  onModeChange,
  selectedPath: controlledPath,
  onSelectFile,
}: {
  snapshot: IntelligenceSnapshot;
  mode: "easy" | "technical";
  onModeChange: (mode: "easy" | "technical") => void;
  selectedPath?: string;
  onSelectFile?: (path: string) => void;
}) {
  const { theme } = useTheme();
  const [selectedStageId, setSelectedStageId] = useState<string>(
    () => snapshot.projectSummary.flowStages[0]?.id ?? "",
  );
  const [internalPath, setInternalPath] = useState<string>(
    () =>
      snapshot.entryPoints[0] ??
      snapshot.files.find((f) => f.status === "analyzed")?.path ??
      snapshot.files[0]?.path ??
      "",
  );
  const selectedPath = controlledPath ?? internalPath;

  const [highlightLearning, setHighlightLearning] = useState(false);
  const [flowKey, setFlowKey] = useState(0);
  const [noteCount, setNoteCount] = useState(0);
  const [customLinkCount, setCustomLinkCount] = useState(0);
  const [exportNote, setExportNote] = useState("");
  const [fileCode, setFileCode] = useState<string | null>(null);
  const [loadingCode, setLoadingCode] = useState(false);

  const initialGraph = useMemo(
    () => buildInitialGraph(snapshot, mode, selectedStageId, selectedPath, highlightLearning),
    [snapshot, mode, selectedStageId, selectedPath, highlightLearning],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialGraph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialGraph.edges);

  const updateNote = useCallback(
    (id: string, text: string, color?: StickyColor) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, text, ...(color ? { color } : {}) } } : n,
        ),
      );
    },
    [setNodes],
  );

  const deleteNote = useCallback(
    (id: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    },
    [setNodes, setEdges],
  );

  const applyBaseGraph = useCallback(
    (nextMode: "easy" | "technical", nextLearning: boolean) => {
      const fresh = buildInitialGraph(
        snapshot,
        nextMode,
        selectedStageId,
        selectedPath,
        nextLearning,
      );
      setNodes(fresh.nodes);
      setEdges(fresh.edges);
    },
    [snapshot, selectedStageId, selectedPath, setNodes, setEdges],
  );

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

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            animated: true,
            label: "custom flow",
            markerEnd: { type: MarkerType.ArrowClosed, color: "#EA580C" },
            style: { stroke: "#EA580C", strokeWidth: 2.5 },
          },
          eds,
        ),
      );
      setCustomLinkCount((c) => c + 1);
    },
    [setEdges],
  );

  function handleAddStickyNote() {
    const nextIdx = noteCount + 1;
    const id = `sticky-${Date.now()}-${nextIdx}`;
    const colors: StickyColor[] = ["amber", "mint", "blue", "violet"];
    const color = colors[(nextIdx - 1) % colors.length]!;
    setNoteCount(nextIdx);
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: "stickyNote",
        position: { x: 60 + (nextIdx % 3) * 180, y: 20 + Math.floor(nextIdx / 3) * 130 },
        data: {
          text: `Study note #${nextIdx}: `,
          color,
          onUpdate: updateNote,
          onDelete: deleteNote,
        },
      },
    ]);
  }

  function handleReset() {
    setHighlightLearning(false);
    applyBaseGraph(mode, false);
    setNoteCount(0);
    setCustomLinkCount(0);
    setFlowKey((k) => k + 1);
    setExportNote("");
  }

  function handleModeSwitch(nextMode: "easy" | "technical") {
    onModeChange(nextMode);
    applyBaseGraph(nextMode, highlightLearning);
    setFlowKey((k) => k + 1);
  }

  function handleToggleLearningPath() {
    const next = !highlightLearning;
    setHighlightLearning(next);
    applyBaseGraph(mode, next);
  }

  async function handleExportPng() {
    const items = nodesToExportItems(nodes);
    const svg = buildCanvasSvg(items, edges, snapshot.repository, theme === "dark");
    const safeName = snapshot.repository.replace(/[^\w.-]+/g, "-");
    const ok = await exportCanvasAsPng(svg, `devlens-${safeName}-${mode}.png`);
    if (!ok) {
      downloadText(svg, `devlens-${safeName}-${mode}.svg`, "image/svg+xml;charset=utf-8");
      setExportNote("Browser blocked offscreen PNG conversion; exported crisp SVG instead.");
    } else {
      setExportNote("Exported 2x PNG diagram.");
    }
  }

  function handleExportSvg() {
    const items = nodesToExportItems(nodes);
    const svg = buildCanvasSvg(items, edges, snapshot.repository, theme === "dark");
    const safeName = snapshot.repository.replace(/[^\w.-]+/g, "-");
    downloadText(svg, `devlens-${safeName}-${mode}.svg`, "image/svg+xml;charset=utf-8");
    setExportNote("Exported vector SVG diagram.");
  }

  function handleExportJson() {
    const safeName = snapshot.repository.replace(/[^\w.-]+/g, "-");
    downloadText(
      JSON.stringify(
        {
          repository: snapshot.repository,
          mode,
          exportedAt: new Date().toISOString(),
          nodes: nodesToExportItems(nodes),
          edges: edges.map((e) => ({
            id: e.id,
            source: e.source,
            target: e.target,
            label: e.label ?? null,
          })),
        },
        null,
        2,
      ),
      `devlens-${safeName}-${mode}.json`,
      "application/json",
    );
    setExportNote("Exported editable canvas JSON.");
  }

  function selectFile(path: string) {
    if (path !== selectedPath && !snapshot.commitSha.startsWith("demo-fixture")) {
      setLoadingCode(true);
    }
    setInternalPath(path);
    onSelectFile?.(path);
  }

  const activeStage = snapshot.projectSummary.flowStages.find((s) => s.id === selectedStageId);
  const activeFile = snapshot.files.find((f) => f.path === selectedPath) ?? snapshot.files[0];

  return (
    <section
      className="flowchart-section"
      aria-label="Drawable interactive architecture studio canvas"
    >
      <div className="flowchart-head">
        <div>
          <p className="eyebrow">DRAWABLE &amp; EDITABLE ARCHITECTURE STUDIO</p>
          <h2>How this repository runs</h2>
        </div>

        <div className="flowchart-controls">
          <div className="mode-toggle" role="group" aria-label="Flowchart view mode">
            <button
              type="button"
              aria-pressed={mode === "easy"}
              onClick={() => handleModeSwitch("easy")}
            >
              <Workflow size={13} />
              Easy Flowchart
            </button>
            <button
              type="button"
              aria-pressed={mode === "technical"}
              onClick={() => handleModeSwitch("technical")}
            >
              <GitBranch size={13} />
              Technical Architecture
            </button>
          </div>
        </div>
      </div>

      {/* Drawable Studio Toolbar */}
      <div
        className="canvas-tools-bar"
        role="toolbar"
        aria-label="Canvas annotation and export tools"
      >
        <Button type="button" variant="outline" size="sm" onClick={handleAddStickyNote}>
          <StickyNote size={13} />
          Add Sticky Note
        </Button>
        <Button
          type="button"
          variant={highlightLearning ? "default" : "outline"}
          size="sm"
          onClick={handleToggleLearningPath}
          aria-pressed={highlightLearning}
        >
          <Route size={13} />
          {highlightLearning ? "Learning Path Traced" : "Trace Learning Path"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleReset}
          aria-label="Reset flowchart layout"
        >
          <RotateCcw size={13} />
          Reset layout
        </Button>
        <div style={{ marginLeft: "auto", display: "flex", flexWrap: "wrap", gap: 6 }}>
          <Button type="button" variant="outline" size="sm" onClick={handleExportPng}>
            <ImageIcon size={13} />
            PNG
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportSvg}>
            <Download size={13} />
            SVG
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportJson}>
            <Download size={13} />
            JSON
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
        <span className="lab-small" style={{ marginLeft: "auto" }}>
          Tip: Drag nodes freely or drag between circle handles to draw custom arrows
          {customLinkCount > 0 ? ` (${customLinkCount} added)` : ""}.
        </span>
      </div>

      {exportNote && (
        <p
          role="status"
          className="lab-small"
          style={{ margin: 0, color: "var(--dev-green)", fontWeight: 600 }}
        >
          {exportNote}
        </p>
      )}

      <div className="flowchart-grid">
        <div className="rf-canvas" style={{ height: 490 }}>
          <ReactFlow
            key={`${mode}-${flowKey}`}
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodesDraggable
            nodesConnectable
            fitView
            onNodeClick={(_, node) => {
              if (node.type === "stickyNote") return;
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
