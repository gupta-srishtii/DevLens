"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Database,
  FileCode2,
  GitBranch,
  Layers3,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { Button } from "../ui/button";

type Chapter = {
  id: string;
  num: string;
  title: string;
  headline: string;
  body: string;
  takeaway: string;
  files: string[];
  accent: "blue" | "cyan" | "green" | "amber" | "violet";
  icon: typeof Sparkles;
};

function buildChapters(snapshot: IntelligenceSnapshot): Chapter[] {
  const analyzed = snapshot.files.filter((f) => f.status === "analyzed");
  const entryFiles = snapshot.entryPoints.length
    ? snapshot.entryPoints.slice(0, 4)
    : analyzed.slice(0, 3).map((f) => f.path);

  const flowFiles = [
    ...snapshot.apiRoutes.map((r) => r.file),
    ...analyzed.filter((f) => f.role === "service" || f.role === "lib").map((f) => f.path),
  ].slice(0, 4);

  const stateFiles = [
    ...analyzed
      .filter((f) => f.role === "model" || f.role === "config" || f.role === "manifest")
      .map((f) => f.path),
    ...snapshot.configFiles,
  ].slice(0, 4);

  const riskNotes: string[] = [];
  if (snapshot.testFiles.length === 0) riskNotes.push("No test files detected in tree");
  const large = analyzed.find((f) => (f.linesOfCode ?? 0) > 320);
  if (large) riskNotes.push(`Large module: ${large.path} (${large.linesOfCode} lines)`);
  const unresolved = analyzed.filter((f) =>
    f.imports.some((i) => !i.target && i.specifier.startsWith(".")),
  );
  if (unresolved.length) riskNotes.push(`${unresolved.length} unresolved relative import(s)`);
  if (snapshot.coverage.partial) riskNotes.push("Bounded file budget active (partial AST scan)");

  return [
    {
      id: "hook",
      num: "01",
      title: "Hook",
      headline: `Why ${snapshot.repository.split("/")[1] ?? snapshot.repository} exists`,
      body: snapshot.projectSummary.problemStatement,
      takeaway: snapshot.projectSummary.whatIsIt,
      files: snapshot.readmeSummary ? [snapshot.readmeSummary.path] : entryFiles.slice(0, 1),
      accent: "blue",
      icon: Sparkles,
    },
    {
      id: "entrypoints",
      num: "02",
      title: "Entrypoints",
      headline: "Where execution kicks off",
      body: snapshot.entryPoints.length
        ? `Bootstraps from ${snapshot.entryPoints.length} detected entrypoint(s) and loads manifests from ${snapshot.manifests[0]?.path ?? "the repository root"}.`
        : `Starts inside top-level source modules across ${snapshot.coverage.analyzedFiles} AST-parsed files.`,
      takeaway:
        "Open the first entrypoint below before reading utilities so the overall control loop makes sense immediately.",
      files: entryFiles,
      accent: "cyan",
      icon: GitBranch,
    },
    {
      id: "flow",
      num: "03",
      title: "Data & Control Flow",
      headline: "How requests move across modules",
      body: snapshot.projectSummary.howItWorks,
      takeaway:
        snapshot.apiRoutes.length > 0
          ? `Detected ${snapshot.apiRoutes.length} route handler(s) including ${snapshot.apiRoutes
              .slice(0, 2)
              .map((r) => `${r.method} ${r.path}`)
              .join(", ")}, wired via ${snapshot.edges.length} resolved local import(s).`
          : `Observed ${snapshot.edges.length} verified static module connection(s) linking core code.`,
      files: flowFiles.length ? flowFiles : entryFiles,
      accent: "green",
      icon: Layers3,
    },
    {
      id: "state",
      num: "04",
      title: "State & Storage",
      headline: "Databases, manifests & runtime setup",
      body: snapshot.architecture.databaseSignals.length
        ? `Persistence signals found: ${snapshot.architecture.databaseSignals.join("; ")}.`
        : `State & configuration rely on ${snapshot.manifests.length} manifest(s) and ${snapshot.configFiles.length} config file(s) without an external ORM detected in root packages.`,
      takeaway:
        snapshot.lockfiles.length > 0
          ? `Reproducible installs anchored by ${snapshot.lockfiles[0]}.`
          : "No lockfile detected beside root manifests — check Upgrade & Ideas for next actions.",
      files: stateFiles.length ? stateFiles : snapshot.manifests.map((m) => m.path),
      accent: "amber",
      icon: Database,
    },
    {
      id: "risks",
      num: "05",
      title: "Risks & Next Moves",
      headline: "Where to harden or extend next",
      body: riskNotes.length
        ? riskNotes.join(" · ") + "."
        : `Tested foundation detected (${snapshot.testFiles.length} test file(s)); check Upgrade & Ideas or Repo Doctor for deeper audits.`,
      takeaway:
        "Use the Upgrade & Ideas tab for copyable build prompts and Repo Doctor for cycle/secret checks.",
      files: [...unresolved.map((u) => u.path), ...snapshot.testFiles.slice(0, 2)].slice(0, 4),
      accent: "violet",
      icon: ShieldAlert,
    },
  ];
}

export function ScrollyChapterDeck({
  snapshot,
  onSelectFile,
}: {
  snapshot: IntelligenceSnapshot;
  onSelectFile?: (path: string) => void;
}) {
  const chapters = useMemo(() => buildChapters(snapshot), [snapshot]);
  const [activeIndex, setActiveIndex] = useState(0);
  const reduced = useReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);

  const active = chapters[activeIndex] ?? chapters[0]!;
  const ActiveIcon = active.icon;
  const manualLockRef = useRef(false);
  const lockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = listRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-chapter-index]"));
    const observer = new IntersectionObserver(
      (entries) => {
        if (manualLockRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) {
          const idx = Number(visible.target.getAttribute("data-chapter-index"));
          if (!Number.isNaN(idx)) setActiveIndex(idx);
        }
      },
      { root, threshold: [0.55, 0.75] },
    );
    cards.forEach((c) => observer.observe(c));
    return () => {
      observer.disconnect();
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    };
  }, [chapters]);

  const jumpTo = useCallback(
    (index: number) => {
      manualLockRef.current = true;
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = window.setTimeout(() => {
        manualLockRef.current = false;
      }, 700);
      setActiveIndex(index);
      const el = listRef.current?.querySelector<HTMLElement>(`[data-chapter-index="${index}"]`);
      if (typeof el?.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      }
    },
    [reduced],
  );

  return (
    <section className="scrolly-deck" aria-label="Scrollytelling repository walkthrough">
      <div className="scrolly-head">
        <div>
          <p className="eyebrow">SCROLLYTELLING WALKTHROUGH · CHAPTER {active.num} / 05</p>
          <h3>Guided code tour: Hook to Next Moves</h3>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {chapters.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              className={`chapter-pill ${idx === activeIndex ? "active" : ""}`}
              onClick={() => jumpTo(idx)}
              aria-pressed={idx === activeIndex}
            >
              {ch.num} {ch.title}
            </button>
          ))}
        </div>
      </div>

      <div className="scrolly-grid">
        {/* Scroll-linked Chapter Narrative Stream */}
        <div
          ref={listRef}
          className="scrolly-stream"
          role="region"
          aria-label="Scrollable chapters"
        >
          {chapters.map((ch, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <article
                key={ch.id}
                data-chapter-index={idx}
                className={`scrolly-card accent-${ch.accent} ${isCurrent ? "is-current" : ""}`}
                onClick={() => jumpTo(idx)}
              >
                <div className="scrolly-card-top">
                  <span className="scrolly-num">CHAPTER {ch.num}</span>
                  <strong>{ch.title}</strong>
                </div>
                <h4>{ch.headline}</h4>
                <p>{ch.body}</p>
              </article>
            );
          })}
        </div>

        {/* Sticky Live Evidence Stage synced with active scroll chapter */}
        <div className="scrolly-stage" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className={`scrolly-stage-card accent-${active.accent}`}
            >
              <div className="scrolly-stage-head">
                <span className="lab-pill">
                  <ActiveIcon size={13} />
                  {active.num} · {active.title}
                </span>
                <div style={{ display: "inline-flex", gap: 6 }}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Previous chapter"
                    onClick={() => jumpTo((activeIndex - 1 + chapters.length) % chapters.length)}
                  >
                    <ChevronLeft size={13} />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Next chapter"
                    onClick={() => jumpTo((activeIndex + 1) % chapters.length)}
                  >
                    <ChevronRight size={13} />
                  </Button>
                </div>
              </div>

              <h4>{active.headline}</h4>
              <p className="scrolly-takeaway">{active.takeaway}</p>

              {active.files.length > 0 && (
                <div style={{ display: "grid", gap: 6 }}>
                  <span className="lab-small" style={{ fontWeight: 600 }}>
                    Inspected evidence files (click to preview below):
                  </span>
                  <div className="rf-expanded-files" style={{ marginTop: 0 }}>
                    {active.files.map((filePath) => (
                      <button
                        key={filePath}
                        type="button"
                        className="rf-file-chip"
                        onClick={() => onSelectFile?.(filePath)}
                      >
                        <FileCode2 size={12} />
                        {filePath}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
