"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { FileCode2, Pause, Play, RotateCcw, SkipBack, SkipForward, Sparkles } from "lucide-react";
import type { ProjectFlowStage } from "@/lib/intelligence/types";
import { Button } from "../ui/button";

export function AnimatedFlowStage({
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
    ? stages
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
    }, 2200);
    return () => window.clearInterval(timer);
  }, [playing, safeStages.length]);

  const current = safeStages[activeIndex] ?? safeStages[0]!;

  return (
    <section className="animated-stage-box" aria-label="Animated interactive execution explainer">
      <div className="stage-controls-bar">
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>
            ANIMATED EXECUTION EXPLAINER · STEP {activeIndex + 1} OF {safeStages.length}
          </p>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
            Follow a request through the codebase
          </h3>
        </div>

        <div className="workflow-actions" role="group" aria-label="Flow animation playback">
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

      <div className="stage-nodes-strip">
        {safeStages.map((stage, idx) => {
          const active = idx === activeIndex;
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
              animate={active && !reduced ? { y: -3 } : { y: 0 }}
              transition={{ duration: 0.22 }}
              aria-pressed={active}
            >
              <span className="stage-packet-badge">
                {active ? <Sparkles size={10} /> : null}
                STEP {idx + 1}
              </span>
              <strong style={{ fontSize: 13 }}>{stage.title.replace(/^\d+\.\s*/, "")}</strong>
              <small style={{ fontSize: 11.5, color: "var(--dev-muted)" }}>{stage.subtitle}</small>
            </motion.button>
          );
        })}
      </div>

      <div className="stage-caption-card">
        <div style={{ display: "grid", gap: 4 }}>
          <strong style={{ fontSize: 14 }}>
            Step {activeIndex + 1}: {current.title.replace(/^\d+\.\s*/, "")}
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
