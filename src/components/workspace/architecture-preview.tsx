"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, FileCode2, GitBranch, Lightbulb, Stethoscope, Workflow } from "lucide-react";

const NODES = [
  {
    id: "source",
    title: "GitHub URL",
    sub: "Tree & manifests",
    caption: "Parses README, package manifests, entrypoints & routes without cloning.",
    icon: GitBranch,
    color: "var(--dev-cyan)",
    x: 22,
    y: 122,
  },
  {
    id: "story",
    title: "Story + Flow Stage",
    sub: "Play / Step / Canvas",
    caption: "Synthesizes Problem & Solution, plus a drawable canvas with sticky notes & exports.",
    icon: Workflow,
    color: "var(--dev-blue)",
    x: 200,
    y: 40,
  },
  {
    id: "doctor",
    title: "Repo Doctor",
    sub: "Circular deps & secrets",
    caption: "Flags broken entrypoints, tracked .env risks, failing scripts & missing tests.",
    icon: Stethoscope,
    color: "var(--dev-coral)",
    x: 200,
    y: 202,
  },
  {
    id: "advisor",
    title: "Upgrade Advisor",
    sub: "Next features & roadmap",
    caption: "Suggests stack-tailored improvements, copyable build prompts & reading order.",
    icon: Lightbulb,
    color: "var(--dev-green)",
    x: 374,
    y: 122,
  },
] as const;

type NodeId = (typeof NODES)[number]["id"];

export function ArchitecturePreview() {
  const [active, setActive] = useState<NodeId>("story");
  const reduced = useReducedMotion();
  const current = NODES.find((n) => n.id === active) ?? NODES[1];

  const paths = [
    {
      id: "p1",
      d: "M 150 154 C 178 154, 174 72, 200 72",
      active: active === "source" || active === "story",
      color: "var(--dev-blue)",
    },
    {
      id: "p2",
      d: "M 150 154 C 178 154, 174 234, 200 234",
      active: active === "source" || active === "doctor",
      color: "var(--dev-coral)",
    },
    {
      id: "p3",
      d: "M 340 72 C 362 72, 356 154, 374 154",
      active: active === "story" || active === "advisor",
      color: "var(--dev-green)",
    },
    {
      id: "p4",
      d: "M 340 234 C 362 234, 356 154, 374 154",
      active: active === "doctor" || active === "advisor",
      color: "var(--dev-violet)",
    },
  ];

  return (
    <motion.div
      className="anim-preview"
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      aria-label="Animated DevLens Studio flowchart preview"
    >
      <div className="anim-preview-top">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <FileCode2 size={13} style={{ color: "var(--dev-blue)" }} />
          POSTER FLOW STUDIO
        </span>
        <span className="anim-status-dot">
          <i />
          Click any station
        </span>
      </div>

      <div className="anim-preview-stage">
        <svg viewBox="0 0 535 305" className="anim-preview-svg" aria-hidden="true">
          {paths.map((p, idx) => (
            <g key={p.id}>
              <path d={p.d} fill="none" stroke="var(--dev-border)" strokeWidth="2" />
              <motion.path
                d={p.d}
                fill="none"
                stroke={p.active ? p.color : "var(--dev-border-strong)"}
                strokeWidth={p.active ? 2.8 : 1.5}
                strokeLinecap="round"
                initial={reduced ? false : { pathLength: 0, opacity: 0.35 }}
                animate={{ pathLength: 1, opacity: p.active ? 1 : 0.4 }}
                transition={{ duration: 0.65, delay: idx * 0.08 }}
              />
              {!reduced && p.active && (
                <circle r="4.2" fill={p.color}>
                  <animateMotion dur="2s" repeatCount="indefinite" path={p.d} />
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
              style={{
                left: `${(node.x / 535) * 100}%`,
                top: `${(node.y / 305) * 100}%`,
                borderTop: `3.5px solid ${node.color}`,
              }}
              initial={reduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.07 * index }}
              whileHover={reduced ? undefined : { y: -2 }}
              aria-pressed={isSelected}
            >
              <div className="anim-node-head" style={{ color: node.color }}>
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
          Open studio <ArrowRight size={13} />
        </Link>
      </div>
    </motion.div>
  );
}
