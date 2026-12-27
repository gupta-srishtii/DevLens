"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Bell, Braces, GitBranch, Layers3, Wrench } from "lucide-react";

const NODES = [
  {
    id: "source",
    title: "GitHub URL",
    sub: "Public or App-auth",
    caption: "Parses manifests, routes & AST symbols without cloning.",
    icon: GitBranch,
    x: 24,
    y: 126,
  },
  {
    id: "intel",
    title: "Architecture Graph",
    sub: "React Flow + Mermaid",
    caption: "Interactive module layers, API flows & line-cited explanations.",
    icon: Layers3,
    x: 204,
    y: 44,
  },
  {
    id: "revival",
    title: "Repo Revival",
    sub: "7-point diagnostics",
    caption: "Finds broken imports, vulnerable deps, missing tests & secrets.",
    icon: Wrench,
    x: 204,
    y: 208,
  },
  {
    id: "guardian",
    title: "Push Guardian",
    sub: "Signed webhooks",
    caption: "Checks pushes & PRs automatically and reports GitHub Check Runs.",
    icon: Bell,
    x: 378,
    y: 126,
  },
] as const;

type NodeId = (typeof NODES)[number]["id"];

export function ArchitecturePreview() {
  const [active, setActive] = useState<NodeId>("intel");
  const reduced = useReducedMotion();
  const current = NODES.find((n) => n.id === active) ?? NODES[1];

  const paths = [
    {
      id: "p1",
      d: "M 142 156 C 175 156, 170 76, 204 76",
      active: active === "source" || active === "intel",
    },
    {
      id: "p2",
      d: "M 142 156 C 175 156, 170 238, 204 238",
      active: active === "source" || active === "revival",
    },
    {
      id: "p3",
      d: "M 332 76 C 358 76, 354 156, 378 156",
      active: active === "intel" || active === "guardian",
    },
    {
      id: "p4",
      d: "M 332 238 C 358 238, 354 156, 378 156",
      active: active === "revival" || active === "guardian",
    },
  ];

  return (
    <motion.div
      className="anim-preview"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      aria-label="Animated DevLens pipeline preview"
    >
      <div className="anim-preview-top">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Braces size={13} />
          LIVE PIPELINE
        </span>
        <span className="anim-status-dot">
          <i />
          AST + Webhooks
        </span>
      </div>

      <div className="anim-preview-stage">
        <svg viewBox="0 0 530 310" className="anim-preview-svg" aria-hidden="true">
          {paths.map((p, idx) => (
            <g key={p.id}>
              <path d={p.d} fill="none" stroke="var(--dev-border-strong)" strokeWidth="1.5" />
              <motion.path
                d={p.d}
                fill="none"
                stroke={p.active ? "var(--dev-cyan)" : "var(--dev-blue)"}
                strokeWidth={p.active ? 2.2 : 1.4}
                strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0, opacity: 0.3 }}
                animate={{ pathLength: 1, opacity: p.active ? 1 : 0.45 }}
                transition={{ duration: 0.7, delay: idx * 0.08 }}
              />
              {!reduced && p.active && (
                <circle r="3.2" fill="var(--dev-cyan)">
                  <animateMotion dur="2.2s" repeatCount="indefinite" path={p.d} />
                </circle>
              )}
            </g>
          ))}
        </svg>

        {NODES.map((node, index) => {
          const Icon = node.icon;
          const isSelected = active === node.id;
          return (
            <motion.button
              key={node.id}
              type="button"
              onClick={() => setActive(node.id)}
              className={`anim-node ${isSelected ? "active" : ""}`}
              style={{ left: `${(node.x / 530) * 100}%`, top: `${(node.y / 310) * 100}%` }}
              initial={reduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.08 * index }}
              whileHover={reduced ? undefined : { y: -2 }}
              aria-pressed={isSelected}
            >
              <div className="anim-node-head">
                <Icon size={14} />
                <strong>{node.title}</strong>
              </div>
              <span>{node.sub}</span>
            </motion.button>
          );
        })}
      </div>

      <div className="anim-preview-foot">
        <p key={current.id}>{current.caption}</p>
        <Link href="/demo" className="anim-preview-link">
          Open demo <ArrowRight size={13} />
        </Link>
      </div>
    </motion.div>
  );
}
