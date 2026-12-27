"use client";
import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Edge,
  type Node,
  MarkerType,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Download, Search } from "lucide-react";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { Button } from "../ui/button";
import { downloadText } from "@/lib/reports";

export function ReactFlowGraph({
  snapshot,
  mode,
  selectedPath,
  onSelectFile,
}: {
  snapshot: IntelligenceSnapshot;
  mode: "architecture" | "dependencies";
  selectedPath: string;
  onSelectFile: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [expandedModule, setExpandedModule] = useState<string | null>(null);

  const { nodes, edges } = useMemo<{ nodes: Node[]; edges: Edge[] }>(() => {
    if (mode === "architecture") {
      const archNodes: Node[] = snapshot.architecture.nodes.map((node, index) => ({
        id: node.id,
        position: { x: (index % 3) * 280 + 20, y: Math.floor(index / 3) * 165 + 20 },
        data: {
          label: (
            <div className="rf-node-card">
              <span className="rf-node-tag">{node.layer.toUpperCase()}</span>
              <strong>{node.label}</strong>
              <small>
                {node.paths.length} file(s) · {node.confidence} confidence
              </small>
            </div>
          ),
        },
        className: `rf-custom-node layer-${node.layer} ${expandedModule === node.id ? "selected" : ""}`,
      }));

      const archEdges: Edge[] = snapshot.architecture.edges.map((edge) => ({
        id: edge.id,
        source: edge.from,
        target: edge.to,
        label: edge.label,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#58a6ff", strokeWidth: 1.6 },
        labelStyle: { fill: "#9fb4cc", fontSize: 11 },
      }));

      return { nodes: archNodes, edges: archEdges };
    }

    // Dependency mode: filter files matching query or connected to selectedPath
    const analyzed = snapshot.files.filter((f) => f.status === "analyzed");
    const matching = analyzed.filter((f) => {
      if (query.trim()) return f.path.toLowerCase().includes(query.trim().toLowerCase());
      if (!selectedPath) return true;
      const fileObj = analyzed.find((item) => item.path === selectedPath);
      const related = new Set([
        selectedPath,
        ...(fileObj?.importedBy ?? []),
        ...(fileObj?.imports.filter((i) => i.target).map((i) => i.target!) ?? []),
      ]);
      return related.has(f.path);
    });

    const visible = (matching.length ? matching : analyzed).slice(0, 28);
    const visibleSet = new Set(visible.map((f) => f.path));

    const depNodes: Node[] = visible.map((file, idx) => ({
      id: file.path,
      position: { x: (idx % 4) * 240 + 20, y: Math.floor(idx / 4) * 125 + 20 },
      data: {
        label: (
          <div className="rf-node-card">
            <span className="rf-node-tag">{file.role.toUpperCase()}</span>
            <strong>{file.path.split("/").pop()}</strong>
            <small>{file.path}</small>
          </div>
        ),
      },
      className: `rf-custom-node ${file.path === selectedPath ? "selected" : ""} ${file.role === "test" ? "is-test" : ""}`,
    }));

    const depEdges: Edge[] = snapshot.edges
      .filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to))
      .map((e, idx) => ({
        id: `${e.from}->${e.to}-${idx}`,
        source: e.from,
        target: e.to,
        animated: !e.typeOnly && (e.from === selectedPath || e.to === selectedPath),
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          stroke: e.from === selectedPath || e.to === selectedPath ? "#56d4dd" : "#445873",
          strokeDasharray: e.typeOnly ? "5 5" : undefined,
          strokeWidth: e.from === selectedPath || e.to === selectedPath ? 2 : 1.2,
        },
      }));

    return { nodes: depNodes, edges: depEdges };
  }, [snapshot, mode, selectedPath, query, expandedModule]);

  const expandedLayer = snapshot.architecture.nodes.find((n) => n.id === expandedModule);

  return (
    <div className="rf-wrapper">
      <div className="rf-toolbar">
        {mode === "dependencies" ? (
          <label className="rf-search">
            <Search size={14} />
            <span className="sr-only">Filter dependency graph nodes</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter graph files (leave empty for selected neighborhood)…"
            />
          </label>
        ) : (
          <span className="rf-hint">
            Click a layer node to expand its source files, or drag/zoom to inspect connections.
          </span>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            downloadText(
              JSON.stringify(
                { mode, repository: snapshot.repository, nodes: nodes.map((n) => n.id), edges },
                null,
                2,
              ),
              `devlens-${mode}-graph.json`,
              "application/json",
            )
          }
        >
          <Download size={14} />
          Export graph JSON
        </Button>
      </div>

      <div className="rf-canvas" role="region" aria-label={`Interactive ${mode} graph`}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_, node) => {
            if (mode === "architecture") {
              setExpandedModule((prev) => (prev === node.id ? null : node.id));
            } else {
              onSelectFile(node.id);
            }
          }}
        >
          <Background gap={20} size={1} />
          <Controls />
          <MiniMap pannable zoomable />
        </ReactFlow>
      </div>

      {mode === "architecture" && expandedLayer && (
        <div className="rf-expanded-drawer">
          <div className="rf-expanded-head">
            <strong>{expandedLayer.label}</strong>
            <span>{expandedLayer.paths.length} file(s)</span>
          </div>
          <p>{expandedLayer.description}</p>
          <div className="rf-expanded-files">
            {expandedLayer.paths.map((p) => (
              <button key={p} onClick={() => onSelectFile(p)} className="rf-file-chip">
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      <details className="rf-accessible-list">
        <summary>
          Accessible node & edge table ({nodes.length} nodes, {edges.length} edges)
        </summary>
        <ul>
          {nodes.map((node) => (
            <li key={node.id}>
              <button
                onClick={() => {
                  if (mode === "dependencies") onSelectFile(node.id);
                  else setExpandedModule(node.id);
                }}
              >
                {node.id}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
