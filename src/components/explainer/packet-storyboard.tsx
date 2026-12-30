"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { FileCode2, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import type { ProjectFlowStage } from "@/lib/intelligence/types";
import { Button } from "../ui/button";

const LAYER_STYLES: Record<
  ProjectFlowStage["layer"],
  { accent: string; wash: string; label: string }
> = {
  frontend: { accent: "#0369A1", wash: "var(--dev-cyan-wash)", label: "UI" },
  api: { accent: "#2563EB", wash: "var(--dev-blue-wash)", label: "API" },
  services: { accent: "#047857", wash: "var(--dev-green-wash)", label: "CORE" },
  data: { accent: "#C2410C", wash: "var(--dev-coral-wash)", label: "DATA" },
  external: { accent: "#6D28D9", wash: "var(--dev-violet-wash)", label: "OUT" },
};

export function PacketStoryboard({
  stages,
  selectedFile,
  onSelectFile,
}: {
  stages: ProjectFlowStage[];
  selectedFile?: string;
  onSelectFile?: (path: string) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();

  const safeStages = stages.length
    ? stages.slice(0, 5)
    : [
        {
          id: "fallback-input",
          title: "1. Input / Entry",
          subtitle: "Caller or browser action",
          layer: "frontend" as const,
          files: [],
          summary: "Starts execution in the primary repository entry file.",
        },
        {
          id: "fallback-core",
          title: "2. Core Processing",
          subtitle: "Repository logic & modules",
          layer: "services" as const,
          files: [],
          summary: "Transforms data, runs validations, and produces application output.",
        },
      ];

  useEffect(() => {
    if (!playing || safeStages.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeStages.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [playing, safeStages.length]);

  const safeIdx = Math.min(activeIndex, safeStages.length - 1);
  const current = safeStages[safeIdx] ?? safeStages[0]!;
  const prevIdx = safeIdx > 0 ? safeIdx - 1 : 0;

  // SVG horizontal relay coordinates across fixed 900x110 canvas
  const stepX = (idx: number) =>
    safeStages.length === 1 ? 450 : 95 + (idx / (safeStages.length - 1)) * 710;

  const hopPath =
    safeStages.length > 1
      ? `M ${stepX(prevIdx)} 52 Q ${(stepX(prevIdx) + stepX(safeIdx)) / 2} 14, ${stepX(safeIdx)} 52`
      : "M 450 52 L 450 52";

  return (
    <section className="animated-stage-box" aria-label="Animated SVG and request packet storyboard">
      <div className="stage-controls-bar">
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>
            ANIMATED VECTOR PACKET STORYBOARD · STEP {safeIdx + 1} OF {safeStages.length}
          </p>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
            Follow a request packet across real modules
          </h3>
        </div>

        <div className="workflow-actions" role="group" aria-label="Packet animation controls">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPlaying(false);
              setActiveIndex((prev) => (prev - 1 + safeStages.length) % safeStages.length);
            }}
            aria-label="Previous flow step"
          >
            <SkipBack size={13} />
            Prev
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause flow animation" : "Play flow animation"}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPlaying(false);
              setActiveIndex((prev) => (prev + 1) % safeStages.length);
            }}
            aria-label="Next flow step"
          >
            Next
            <SkipForward size={13} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setPlaying(false);
              setActiveIndex(0);
            }}
            aria-label="Reset flow animation"
          >
            <RotateCcw size={13} />
            Reset
          </Button>
        </div>
      </div>

      {/* Crisp SVG Vector Hop Track with Pulsing Nodes & Animated Packet */}
      <div className="packet-svg-wrap" aria-hidden="true">
        <svg viewBox="0 0 900 105" className="packet-svg-track">
          {safeStages.slice(0, -1).map((stage, idx) => {
            const x1 = stepX(idx);
            const x2 = stepX(idx + 1);
            const passed = idx < safeIdx;
            return (
              <line
                key={stage.id}
                x1={x1}
                y1={52}
                x2={x2}
                y2={52}
                stroke={passed ? "var(--dev-blue)" : "var(--dev-border)"}
                strokeWidth={passed ? 3.5 : 2.5}
                strokeDasharray={passed ? undefined : "6 6"}
              />
            );
          })}

          {/* Animated active request packet gliding across curved hop */}
          {!reduced && safeStages.length > 1 && (
            <path
              d={hopPath}
              fill="none"
              stroke="var(--dev-coral)"
              strokeWidth="2"
              opacity="0.55"
            />
          )}
          {!reduced && (
            <circle r="6" fill="var(--dev-coral)" stroke="var(--dev-ink)" strokeWidth="1.5">
              <animateMotion dur="1.8s" repeatCount="indefinite" path={hopPath} />
            </circle>
          )}

          {safeStages.map((stage, idx) => {
            const cx = stepX(idx);
            const st = LAYER_STYLES[stage.layer] ?? LAYER_STYLES.services;
            const isCurrent = idx === safeIdx;
            return (
              <g key={stage.id}>
                {isCurrent && !reduced && (
                  <circle cx={cx} cy={52} r={24} fill="none" stroke={st.accent} strokeWidth="2">
                    <animate
                      attributeName="r"
                      values="18;28;18"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.8;0.1;0.8"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
                <circle
                  cx={cx}
                  cy={52}
                  r={18}
                  fill={isCurrent ? st.accent : "var(--dev-surface)"}
                  stroke="var(--dev-ink)"
                  strokeWidth="2.2"
                />
                <text
                  x={cx}
                  y={56}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="monospace"
                  fill={isCurrent ? "#FFFFFF" : "var(--dev-text)"}
                >
                  {st.label}
                </text>
                <text
                  x={cx}
                  y={90}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="var(--dev-muted)"
                >
                  {stage.title.replace(/^\d+\.\s*/, "").slice(0, 18)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Station Cards */}
      <div className="stage-nodes-strip">
        {safeStages.map((stage, idx) => {
          const active = idx === safeIdx;
          return (
            <motion.button
              key={stage.id}
              type="button"
              className={`stage-cartoon-node layer-${stage.layer} ${active ? "is-active" : ""}`}
              onClick={() => {
                setPlaying(false);
                setActiveIndex(idx);
                if (stage.files[0]) onSelectFile?.(stage.files[0]);
              }}
              whileHover={reduced ? undefined : { y: -2 }}
              animate={active && !reduced ? { y: -3 } : { y: 0 }}
              transition={{ duration: 0.2 }}
              aria-pressed={active}
            >
              <span className="stage-packet-badge">STEP {idx + 1}</span>
              <strong style={{ fontSize: 13 }}>{stage.title.replace(/^\d+\.\s*/, "")}</strong>
              <small style={{ fontSize: 11.5, color: "var(--dev-muted)" }}>{stage.subtitle}</small>
            </motion.button>
          );
        })}
      </div>

      <div className="stage-caption-card">
        <div style={{ display: "grid", gap: 4 }}>
          <strong style={{ fontSize: 14 }}>
            Step {safeIdx + 1}: {current.title.replace(/^\d+\.\s*/, "")}
          </strong>
          <p style={{ margin: 0, fontSize: 13, color: "var(--dev-text)" }}>{current.summary}</p>
        </div>
        {current.files.length > 0 && (
          <div className="rf-expanded-files" style={{ marginTop: 0 }}>
            {current.files.slice(0, 3).map((filePath) => (
              <button
                key={filePath}
                type="button"
                className={`rf-file-chip ${selectedFile === filePath ? "active" : ""}`}
                onClick={() => onSelectFile?.(filePath)}
              >
                <FileCode2 size={12} />
                {filePath}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
