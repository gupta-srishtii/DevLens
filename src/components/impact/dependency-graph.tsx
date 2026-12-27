"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "../ui/button";
import type { ImpactSelection, ImpactSnapshot } from "@/lib/impact/types";

export function DependencyGraph({
  snapshot,
  selection,
  selected,
  onSelect,
}: {
  snapshot: ImpactSnapshot;
  selection: ImpactSelection;
  selected: string;
  onSelect: (path: string) => void;
}) {
  const [all, setAll] = useState(false);
  const [view, setView] = useState({ x: 15, y: 20, zoom: 1 });
  const [hover, setHover] = useState<string | null>(null);
  const [mobileGraph, setMobileGraph] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const drag = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);
  const reduced = useReducedMotion();
  const marker = useId().replace(/:/g, "");
  const roots = useMemo(() => new Set(selection.roots), [selection.roots]);
  const affected = useMemo(
    () => new Map(selection.affected.map((file) => [file.path, file])),
    [selection.affected],
  );
  const outgoing = useMemo(
    () => new Set(snapshot.edges.filter((edge) => roots.has(edge.from)).map((edge) => edge.to)),
    [snapshot.edges, roots],
  );
  const layout = useMemo(() => {
    const relevant = snapshot.nodes.filter(
      (node) =>
        node.path === selected ||
        roots.has(node.path) ||
        affected.has(node.path) ||
        outgoing.has(node.path),
    );
    const nodes = (all ? snapshot.nodes : relevant).slice(0, 32);
    const rows = new Map<number, number>();
    const points = nodes.map((node, index) => {
      const column = all
        ? index % 3
        : roots.has(node.path) || node.path === selected
          ? 0
          : affected.has(node.path)
            ? Math.min(affected.get(node.path)!.depth, 2)
            : 2;
      const row = rows.get(column) ?? 0;
      rows.set(column, row + 1);
      return { ...node, x: 24 + column * 224, y: 58 + row * 100, column };
    });
    const height = Math.max(360, ...points.map((point) => point.y + 110));
    return {
      nodes: points,
      width: 690,
      height,
      count: all ? snapshot.nodes.length : relevant.length,
    };
  }, [snapshot.nodes, all, selected, roots, affected, outgoing]);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === 0) return;
      const zoom = Math.min(
        1,
        (element.clientWidth - 20) / layout.width,
        (element.clientHeight - 30) / layout.height,
      );
      setView({ x: 10, y: 15, zoom: Math.max(0.35, zoom) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [layout.width, layout.height, mobileGraph]);
  const pointMap = new Map(layout.nodes.map((node) => [node.path, node]));
  const pathEdges = new Set(
    selection.affected.flatMap((file) =>
      file.chain.slice(1).map((path, index) => `${path}\0${file.chain[index]}`),
    ),
  );
  function fit() {
    const element = viewport.current;
    if (!element) return;
    setView({
      x: 10,
      y: 15,
      zoom: Math.max(
        0.35,
        Math.min(
          1,
          (element.clientWidth - 20) / layout.width,
          (element.clientHeight - 30) / layout.height,
        ),
      ),
    });
  }
  return (
    <section
      className={`lab-graph ${mobileGraph ? "show-mobile-graph" : ""}`}
      aria-label="Dependency graph explorer"
    >
      <div className="lab-graph-toolbar">
        <div className="lab-segment" role="group" aria-label="Graph scope">
          <button aria-pressed={!all} onClick={() => setAll(false)}>
            Change neighborhood
          </button>
          <button aria-pressed={all} onClick={() => setAll(true)}>
            All source files
          </button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="lab-mobile-toggle"
          onClick={() => setMobileGraph(!mobileGraph)}
        >
          {mobileGraph ? "Use file list" : "Show visual graph"}
        </Button>
      </div>
      <div className="lab-graph-visual">
        <div className="lab-graph-labels">
          <span>SELECTED CHANGE</span>
          <span>DIRECT DEPENDENTS</span>
          <span>TRANSITIVE / CONTEXT</span>
        </div>
        <div
          ref={viewport}
          className="lab-graph-viewport"
          role="region"
          aria-label="Pannable dependency graph. Drag the background to pan. Select a node, or use the file list."
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            const moves: Record<string, [number, number]> = {
              ArrowLeft: [30, 0],
              ArrowRight: [-30, 0],
              ArrowUp: [0, 30],
              ArrowDown: [0, -30],
            };
            const delta = moves[event.key];
            if (delta) {
              event.preventDefault();
              setView((old) => ({ ...old, x: old.x + delta[0], y: old.y + delta[1] }));
            }
          }}
          onPointerDown={(event) => {
            if ((event.target as Element).closest("button")) return;
            drag.current = { x: event.clientX, y: event.clientY, originX: view.x, originY: view.y };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (start)
              setView((old) => ({
                ...old,
                x: start.originX + event.clientX - start.x,
                y: start.originY + event.clientY - start.y,
              }));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <div
            className="lab-graph-stage"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            }}
          >
            <svg
              width={layout.width}
              height={layout.height}
              aria-hidden="true"
              className="lab-graph-edges"
            >
              <defs>
                <marker
                  id={`edge-${marker}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#61738d" />
                </marker>
                <marker
                  id={`active-${marker}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#83ded6" />
                </marker>
              </defs>
              {snapshot.edges.map((edge, index) => {
                const from = pointMap.get(edge.from),
                  to = pointMap.get(edge.to);
                if (!from || !to) return null;
                const active =
                  pathEdges.has(`${edge.from}\0${edge.to}`) ||
                  hover === edge.from ||
                  hover === edge.to;
                const startX = from.x + (from.x > to.x ? 0 : 176);
                const endX = to.x + (from.x > to.x ? 176 : 0);
                const bend = (startX + endX) / 2;
                return (
                  <motion.path
                    key={`${edge.from}-${edge.to}-${index}`}
                    d={`M${startX},${from.y + 31} C${bend},${from.y + 31} ${bend},${to.y + 31} ${endX},${to.y + 31}`}
                    fill="none"
                    stroke={active ? "#83ded6" : "#354760"}
                    strokeWidth={active ? 1.8 : 1.1}
                    strokeDasharray={edge.typeOnly ? "4 4" : undefined}
                    markerEnd={`url(#${active ? "active" : "edge"}-${marker})`}
                    initial={reduced ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.45 }}
                  />
                );
              })}
            </svg>
            {layout.nodes.map((node, index) => (
              <motion.button
                key={node.path}
                ref={(element) => {
                  refs.current[node.path] = element;
                }}
                className={`lab-graph-node ${roots.has(node.path) ? "root" : affected.has(node.path) ? "affected" : "context"} ${node.isTest ? "test-node" : ""} ${node.status !== "parsed" ? "boundary-node" : ""}`}
                style={{ left: node.x, top: node.y }}
                onClick={() => onSelect(node.path)}
                aria-pressed={selected === node.path}
                aria-label={`Select ${node.path}${node.isTest ? ", candidate test file" : ""}`}
                title={node.path}
                onMouseEnter={() => setHover(node.path)}
                onMouseLeave={() => setHover(null)}
                onKeyDown={(event) => {
                  if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
                    event.preventDefault();
                    event.stopPropagation();
                    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
                    const next =
                      layout.nodes[(index + delta + layout.nodes.length) % layout.nodes.length];
                    if (next) refs.current[next.path]?.focus();
                  }
                }}
                whileHover={reduced ? undefined : { y: -2 }}
                whileTap={reduced ? undefined : { scale: 0.98 }}
              >
                <span className="lab-node-tag">
                  {roots.has(node.path)
                    ? "SELECTED"
                    : node.isTest
                      ? "TEST"
                      : affected.has(node.path)
                        ? `${affected.get(node.path)!.depth} HOPS`
                        : node.status === "parsed"
                          ? "SOURCE"
                          : "NOT PARSED"}
                </span>
                <strong>{node.path.split("/").pop()}</strong>
                <small>
                  {node.path.includes("/")
                    ? node.path.slice(0, node.path.lastIndexOf("/"))
                    : "repository root"}
                </small>
              </motion.button>
            ))}
          </div>
        </div>
        <div className="lab-graph-controls">
          <span>
            {layout.nodes.length} / {layout.count} nodes shown · arrows point from importer to
            imported file
          </span>
          <div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom out"
              onClick={() => setView((old) => ({ ...old, zoom: Math.max(0.35, old.zoom - 0.15) }))}
            >
              <Minus />
            </Button>
            <span className="lab-zoom-value">{Math.round(view.zoom * 100)}%</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zoom in"
              onClick={() => setView((old) => ({ ...old, zoom: Math.min(1.8, old.zoom + 0.15) }))}
            >
              <Plus />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Fit graph to view" onClick={fit}>
              <Maximize2 />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reset graph view"
              onClick={() => setView({ x: 10, y: 15, zoom: 1 })}
            >
              <RotateCcw />
            </Button>
          </div>
        </div>
      </div>
      <div className="lab-mobile-graph">
        <h3>Dependency paths</h3>
        <p>A readable alternative to the visual graph. Each next file imports the previous one.</p>
        {selection.affected.length ? (
          selection.affected.map((file) => (
            <button key={file.path} onClick={() => onSelect(file.path)}>
              <span>
                {file.category} · {file.depth} hops
              </span>
              <strong>{file.path}</strong>
              <small>{file.chain.join(" → ")}</small>
            </button>
          ))
        ) : (
          <p>No dependent path found in the analyzed coverage.</p>
        )}
      </div>
      <div className="lab-graph-legend">
        <span>
          <i className="selected" />
          Selected / changed
        </span>
        <span>
          <i className="dependent" />
          Inferred dependent
        </span>
        <span>
          <i className="test" />
          Test-like file
        </span>
        <span>
          <i className="boundary" />
          Not parsed
        </span>
      </div>
    </section>
  );
}
