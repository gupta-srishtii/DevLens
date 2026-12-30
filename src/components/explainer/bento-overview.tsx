"use client";
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileCode2,
  Layers3,
  Lightbulb,
  Sparkles,
  Target,
} from "lucide-react";
import type { Analysis } from "@/lib/types";
import type { IntelligenceSnapshot, ProjectSummary } from "@/lib/intelligence/types";
import { JargonGlossaryStrip } from "./jargon-tip";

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

function buildRealWorldAnalogy(
  summary: ProjectSummary,
  intelligence: IntelligenceSnapshot | null,
  repoName: string,
): string {
  const hasRoutes = Boolean(intelligence?.apiRoutes.length);
  const hasUi = Boolean(
    intelligence?.files.some((f) => f.role === "page" || f.role === "component"),
  );
  const hasDb = Boolean(intelligence?.architecture.databaseSignals.length);

  if (hasUi && hasRoutes && hasDb) {
    return `Think of ${repoName} like a restaurant: pages take orders from guests, API routes carry validated tickets to kitchen services, and the database remembers every saved order.`;
  }
  if (hasUi && hasRoutes) {
    return `Think of ${repoName} like an airport terminal: the screen guides travelers to a check-in desk, while API handlers verify inputs and dispatch background work.`;
  }
  if (hasRoutes) {
    return `Think of ${repoName} like a postal sorting hub: each HTTP endpoint accepts structured envelopes, validates addresses, and routes payloads into core helper modules.`;
  }
  if (hasUi) {
    return `Think of ${repoName} like an interactive storyboard: reusable screen components transform live state into instant visual feedback in the browser.`;
  }
  return `Think of ${repoName} like a precision toolkit: small focused modules do one clean job each and expose predictable helpers (${summary.startReadingHere[0]?.path ?? "root entry"}) for callers.`;
}

export function BentoOverview({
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
  const analogy = buildRealWorldAnalogy(summary, intelligence, analysis.repository.name);
  const readFirstThree = summary.startReadingHere.slice(0, 3);

  return (
    <section className="bento-studio" aria-label="Bento visual overview and project explainer">
      <div className="proj-overview-head">
        <div>
          <p className="eyebrow">BENTO STUDIO · EXPLAIN THIS REPO FIRST</p>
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

      {/* Tight 4-Zone Bento Grid */}
      <div className="bento-grid">
        {/* Bento Card 1: Analog TL;DR + Core Summary */}
        <article className="bento-tile bento-tldr">
          <div className="proj-label-row">
            <BookOpen size={14} />
            <span>TL;DR ANALOGY &amp; OVERVIEW</span>
          </div>
          <p className="bento-analogy">
            <Sparkles
              size={14}
              style={{ display: "inline", marginRight: 6, color: "var(--dev-violet)" }}
            />
            {analogy}
          </p>
          <p>{summary.whatIsIt}</p>
          {mode === "technical" && intelligence && (
            <p className="lab-small" style={{ marginTop: 6 }}>
              <strong>Snapshot scope:</strong> Branch <code>{intelligence.branch}</code> (
              <code>{intelligence.commitSha.slice(0, 8)}</code>) ·{" "}
              {intelligence.coverage.analyzedFiles}/{intelligence.coverage.eligibleFiles} AST-parsed
              files · {intelligence.apiRoutes.length} route(s) · {intelligence.entryPoints.length}{" "}
              entrypoint(s).
            </p>
          )}
        </article>

        {/* Bento Card 2: Read These 3 Files First */}
        <article className="bento-tile bento-readfirst">
          <div className="proj-label-row violet">
            <Compass size={14} />
            <span>READ THESE 3 FILES FIRST</span>
          </div>
          {readFirstThree.length > 0 ? (
            <ol className="readfirst-list">
              {readFirstThree.map((step, idx) => (
                <li key={step.path}>
                  <button
                    type="button"
                    className="tldr-step-chip"
                    onClick={() => onSelectFile?.(step.path)}
                    title={step.reason}
                  >
                    <strong>#{idx + 1}</strong>
                    <FileCode2 size={12} />
                    <span>{step.path}</span>
                    <ArrowRight size={11} />
                  </button>
                  <small>{step.reason}</small>
                </li>
              ))}
            </ol>
          ) : (
            <p className="lab-small">Open the Code Explorer tab to inspect top-level files.</p>
          )}
        </article>

        {/* Bento Card 3: Problem -> Solution Split */}
        <article className="bento-tile bento-ps">
          <div className="proj-ps-grid">
            <div className="proj-subcard ps-box">
              <div className="proj-label-row amber">
                <Target size={14} />
                <span>PROBLEM IT SOLVES</span>
              </div>
              <p>{summary.problemStatement}</p>
            </div>
            <div className="proj-subcard sol-box">
              <div className="proj-label-row emerald">
                <Lightbulb size={14} />
                <span>HOW IT SOLVES IT</span>
              </div>
              <p>{summary.solution}</p>
            </div>
          </div>
          <p className="lab-small" style={{ margin: "10px 0 0" }}>
            <strong>Execution path:</strong> {summary.howItWorks}
          </p>
        </article>

        {/* Bento Card 4: Stack & Runtime Chips */}
        <article className="bento-tile bento-stack">
          <div className="proj-label-row blue">
            <Layers3 size={14} />
            <span>STACK &amp; RUNTIME CHIPS</span>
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
            <p className="lab-small">No frameworks or languages detected in manifests.</p>
          )}
          {summary.keyFeatures.length > 0 && (
            <ul className="proj-feature-list" style={{ marginTop: 10 }}>
              {summary.keyFeatures.slice(0, 3).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </article>
      </div>

      {/* Plain-Language Jargon Tooltips */}
      <JargonGlossaryStrip analysis={analysis} intelligence={intelligence} />

      {summary.citations.length > 0 && (
        <p className="lab-small" style={{ margin: 0 }}>
          <strong>Verified source citations:</strong>{" "}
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
