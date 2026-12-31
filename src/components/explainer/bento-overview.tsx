"use client";
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileCode2,
  Layers3,
  Lightbulb,
  Target,
  Workflow,
} from "lucide-react";
import type { Analysis } from "@/lib/types";
import type { IntelligenceSnapshot, ProjectSummary } from "@/lib/intelligence/types";
import { JargonGlossaryStrip } from "./jargon-tip";

function concise(text: string, max = 115): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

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
      repo.description || `${repo.full_name} is a ${repo.language ?? "software"} repo on GitHub.`,
    problemStatement: headings.length
      ? `Organizes ${headings.slice(0, 2).join(" & ")} workflows cleanly.`
      : `Provides reusable ${repo.language ?? "source"} modules for ${repo.name}.`,
    solution: `Structured on branch ${repo.default_branch} (${analysis.files?.length ?? 0} root entries).`,
    howItWorks: "Entrypoint -> Core modules -> Output.",
    keyFeatures: headings.length
      ? headings.slice(0, 4)
      : analysis.technologies.map((t) => t.name).slice(0, 4),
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

function buildShortAnalogy(intelligence: IntelligenceSnapshot | null, repoName: string): string {
  const hasRoutes = Boolean(intelligence?.apiRoutes.length);
  const hasUi = Boolean(
    intelligence?.files.some((f) => f.role === "page" || f.role === "component"),
  );
  const hasDb = Boolean(intelligence?.architecture.databaseSignals.length);

  if (hasUi && hasRoutes && hasDb) {
    return `${repoName} = UI storefront -> API router -> DB store.`;
  }
  if (hasUi && hasRoutes) {
    return `${repoName} = interactive screens -> validated API routes.`;
  }
  if (hasRoutes) {
    return `${repoName} = HTTP endpoints -> core domain handlers.`;
  }
  if (hasUi) {
    return `${repoName} = reactive component state -> browser UI.`;
  }
  return `${repoName} = modular library helpers built for reuse.`;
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
  const analogy = buildShortAnalogy(intelligence, analysis.repository.name);
  const readFirstThree = summary.startReadingHere.slice(0, 3);

  return (
    <section className="bento-studio" aria-label="Bento visual overview and project explainer">
      <div className="proj-overview-head">
        <div>
          <p className="eyebrow">BENTO STUDIO · VISUAL SNAPSHOT</p>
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

      {/* Crisp Visual Bento Tiles (short scannable labels, zero text walls) */}
      <div className="bento-grid">
        <article className="bento-tile bento-tldr">
          <div className="proj-label-row">
            <BookOpen size={14} />
            <span>TL;DR ANALOGY</span>
          </div>
          <p className="bento-analogy">
            <Workflow
              size={14}
              style={{ display: "inline", marginRight: 6, color: "var(--dev-violet)" }}
            />
            {analogy}
          </p>
          <p>{concise(summary.whatIsIt, 118)}</p>
        </article>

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
                </li>
              ))}
            </ol>
          ) : (
            <p className="lab-small">Open Code explorer to inspect top-level files.</p>
          )}
        </article>

        <article className="bento-tile bento-ps">
          <div className="proj-ps-grid">
            <div className="proj-subcard ps-box">
              <div className="proj-label-row amber">
                <Target size={14} />
                <span>PROBLEM</span>
              </div>
              <p>{concise(summary.problemStatement, 108)}</p>
            </div>
            <div className="proj-subcard sol-box">
              <div className="proj-label-row emerald">
                <Lightbulb size={14} />
                <span>SOLUTION</span>
              </div>
              <p>{concise(summary.solution, 108)}</p>
            </div>
          </div>
        </article>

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
            <p className="lab-small">No frameworks classified in manifests.</p>
          )}
        </article>
      </div>

      <JargonGlossaryStrip analysis={analysis} intelligence={intelligence} />

      {/* Progressive Disclosure for full technical summary & citations */}
      <details className="disclosure-chip">
        <summary>Inspect detailed breakdown &amp; source citations</summary>
        <div className="disclosure-body">
          <p>
            <strong>Overview:</strong> {summary.whatIsIt}
          </p>
          <p>
            <strong>Problem:</strong> {summary.problemStatement}
          </p>
          <p>
            <strong>Execution:</strong> {summary.howItWorks}
          </p>
          {mode === "technical" && intelligence && (
            <p>
              <strong>Snapshot:</strong> <code>{intelligence.branch}</code> (
              <code>{intelligence.commitSha.slice(0, 8)}</code>) ·{" "}
              {intelligence.coverage.analyzedFiles}/{intelligence.coverage.eligibleFiles} AST-parsed
              files · {intelligence.apiRoutes.length} route(s).
            </p>
          )}
          {summary.citations.length > 0 && (
            <p>
              <strong>Citations:</strong>{" "}
              {summary.citations.map((c, idx) => (
                <span key={c}>
                  {idx > 0 ? " · " : ""}
                  <code>{c}</code>
                </span>
              ))}
            </p>
          )}
        </div>
      </details>
    </section>
  );
}
