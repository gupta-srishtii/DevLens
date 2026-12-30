"use client";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  FileCode2,
  Layers3,
  Lightbulb,
  Target,
} from "lucide-react";
import type { Analysis } from "@/lib/types";
import type { IntelligenceSnapshot, ProjectSummary } from "@/lib/intelligence/types";

function fallbackSummaryFromAnalysis(analysis: Analysis): ProjectSummary {
  const repo = analysis.repository;
  const headings = analysis.readme?.headings ?? [];
  const techStack = [
    ...(analysis.languages ?? []).slice(0, 4).map((l) => ({
      label: `${l.name} ${l.percentage.toFixed(0)}%`,
      category: "language" as const,
      evidence: "GitHub Linguist",
    })),
    ...analysis.technologies.map((t) => ({
      label: t.name,
      category: "tooling" as const,
      evidence: t.evidence,
    })),
  ];

  const rootFiles = (analysis.files ?? []).filter((f) => f.type === "file").slice(0, 3);

  return {
    whatIsIt:
      repo.description ||
      `${repo.full_name} is a public ${repo.language ?? "software"} repository structured around ${analysis.files?.length ?? 0} root entries.`,
    problemStatement: headings.length
      ? `Developers working with ${repo.name} need organized workflows covering ${headings.slice(0, 3).join(", ")} without manual glue code.`
      : `Teams and builders need reusable ${repo.language ?? "source"} modules for ${repo.name} rather than duplicating boilerplate.`,
    solution: `Maintained on branch "${repo.default_branch}" with ${analysis.files?.length ?? 0} inspected root items${analysis.readme ? ` and a ${analysis.readme.words}-word README guide` : ""}.`,
    howItWorks:
      "Inspect root configuration files first, then explore application folders in the canvas or Code Explorer.",
    keyFeatures: headings.length
      ? headings.slice(0, 5)
      : analysis.technologies.map((t) => `${t.name} (detected via ${t.evidence})`).slice(0, 4),
    techStack,
    flowStages: [],
    startReadingHere: rootFiles.map((f) => ({
      path: f.path,
      label: "Root File",
      reason: "Top-level repository file",
    })),
    citations: [
      ...(analysis.readme ? [analysis.readme.path] : []),
      ...rootFiles.map((f) => f.path),
    ],
  };
}

export function ProjectOverviewCard({
  analysis,
  intelligence,
  mode,
  onModeChange,
  onSelectFile,
}: {
  analysis: Analysis;
  intelligence: IntelligenceSnapshot | null;
  mode: "easy" | "technical";
  onModeChange: (mode: "easy" | "technical") => void;
  onSelectFile?: (path: string) => void;
}) {
  const summary = intelligence?.projectSummary ?? fallbackSummaryFromAnalysis(analysis);

  return (
    <section className="proj-overview-card" aria-label="Story and project explanation">
      <div className="proj-overview-head">
        <div>
          <p className="eyebrow">STORY FIRST · PLAIN-ENGLISH REPO EXPLAINER</p>
          <h2>What {analysis.repository.name} builds &amp; how it works</h2>
        </div>
        <div className="mode-toggle" role="group" aria-label="Explanation detail level">
          <button type="button" aria-pressed={mode === "easy"} onClick={() => onModeChange("easy")}>
            Easy mode
          </button>
          <button
            type="button"
            aria-pressed={mode === "technical"}
            onClick={() => onModeChange("technical")}
          >
            Technical mode
          </button>
        </div>
      </div>

      <div className="proj-what-box">
        <div className="proj-label-row">
          <BookOpen size={15} />
          <span>WHAT THIS REPO ACTUALLY IS</span>
        </div>
        <p>{summary.whatIsIt}</p>
        <p className="lab-small" style={{ marginTop: 8 }}>
          <strong>How it runs:</strong> {summary.howItWorks}
        </p>
        {mode === "technical" && intelligence && (
          <p className="lab-small" style={{ marginTop: 6 }}>
            <strong>Inspected snapshot:</strong> Branch <code>{intelligence.branch}</code> (
            <code>{intelligence.commitSha.slice(0, 8)}</code>) ·{" "}
            {intelligence.coverage.analyzedFiles}/{intelligence.coverage.eligibleFiles} AST-parsed
            files · {intelligence.apiRoutes.length} route(s) · {intelligence.entryPoints.length}{" "}
            entry point(s).
          </p>
        )}
      </div>

      {summary.startReadingHere.length > 0 && (
        <div className="tldr-reading-path" aria-label="Start reading here recommended path">
          <Compass size={16} style={{ color: "var(--dev-violet)", flexShrink: 0 }} />
          <strong>Student / Dev TL;DR — Start reading here:</strong>
          {summary.startReadingHere.map((step, idx) => (
            <span key={step.path} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {idx > 0 && <ArrowRight size={13} style={{ color: "var(--dev-violet)" }} />}
              <button
                type="button"
                className="tldr-step-chip"
                onClick={() => onSelectFile?.(step.path)}
                title={`${step.label}: ${step.reason}`}
              >
                <FileCode2 size={12} />
                <span>{step.path}</span>
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="proj-ps-grid">
        <article className="proj-subcard ps-box">
          <div className="proj-label-row amber">
            <Target size={15} />
            <span>PROBLEM IT SOLVES</span>
          </div>
          <p>{summary.problemStatement}</p>
        </article>

        <article className="proj-subcard sol-box">
          <div className="proj-label-row emerald">
            <Lightbulb size={15} />
            <span>HOW IT SOLVES IT</span>
          </div>
          <p>{summary.solution}</p>
        </article>
      </div>

      <div className="proj-bottom-grid">
        <div className="proj-subcard">
          <div className="proj-label-row cyan">
            <CheckCircle2 size={15} />
            <span>KEY CAPABILITIES</span>
          </div>
          {summary.keyFeatures.length ? (
            <ul className="proj-feature-list">
              {summary.keyFeatures.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="lab-small">No feature summary bullets extracted from docs or code.</p>
          )}
        </div>

        <div className="proj-subcard">
          <div className="proj-label-row blue">
            <Layers3 size={15} />
            <span>DETECTED TECH STACK</span>
          </div>
          {summary.techStack.length ? (
            <div className="tech-badge-wrap">
              {summary.techStack.map((badge) => (
                <span
                  key={badge.label}
                  className={`tech-badge cat-${badge.category}`}
                  title={`Detected from ${badge.evidence}`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          ) : (
            <p className="lab-small">No languages or framework manifests classified yet.</p>
          )}
        </div>
      </div>

      {summary.citations.length > 0 && (
        <p className="lab-small" style={{ margin: 0 }}>
          <strong>Source citations:</strong>{" "}
          {summary.citations.map((cite, idx) => (
            <span key={cite}>
              {idx > 0 ? " · " : ""}
              <code>{cite}</code>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
