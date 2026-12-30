"use client";
import { BookOpen, CheckCircle2, Layers3, Lightbulb, Target } from "lucide-react";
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

  return {
    whatIsIt:
      repo.description ||
      `${repo.full_name} is an open-source ${repo.language ?? "software"} repository on GitHub.`,
    problemStatement: headings.length
      ? `Addresses workflows documented across: ${headings.slice(0, 4).join(", ")}.`
      : `Provides structured ${repo.language ?? "source"} modules for developers and users of ${repo.name}.`,
    solution: `Organized on branch "${repo.default_branch}" with ${analysis.files?.length ?? 0} root entries${analysis.readme ? ` and a ${analysis.readme.words}-word README` : ""}.`,
    keyFeatures: headings.length
      ? headings.slice(0, 5)
      : analysis.technologies.map((t) => `${t.name} (detected via ${t.evidence})`).slice(0, 4),
    techStack,
    flowStages: [],
  };
}

export function ProjectOverviewCard({
  analysis,
  intelligence,
  mode,
  onModeChange,
}: {
  analysis: Analysis;
  intelligence: IntelligenceSnapshot | null;
  mode: "easy" | "technical";
  onModeChange: (mode: "easy" | "technical") => void;
}) {
  const summary = intelligence?.projectSummary ?? fallbackSummaryFromAnalysis(analysis);

  return (
    <section className="proj-overview-card" aria-label="Project overview and explanation">
      <div className="proj-overview-head">
        <div>
          <p className="eyebrow">PROJECT EXPLAINED FIRST</p>
          <h2>What {analysis.repository.name} is &amp; how it solves it</h2>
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
          <span>WHAT IS THIS PROJECT?</span>
        </div>
        <p>{summary.whatIsIt}</p>
        {mode === "technical" && intelligence && (
          <p className="lab-small" style={{ marginTop: 8 }}>
            <strong>Technical scope:</strong> Branch <code>{intelligence.branch}</code> (
            <code>{intelligence.commitSha.slice(0, 8)}</code>) ·{" "}
            {intelligence.coverage.analyzedFiles}/{intelligence.coverage.eligibleFiles} AST-parsed
            files · {intelligence.apiRoutes.length} API route(s) · {intelligence.entryPoints.length}{" "}
            entry point(s).
          </p>
        )}
      </div>

      <div className="proj-ps-grid">
        <article className="proj-subcard">
          <div className="proj-label-row amber">
            <Target size={15} />
            <span>PROBLEM STATEMENT</span>
          </div>
          <p>{summary.problemStatement}</p>
        </article>

        <article className="proj-subcard">
          <div className="proj-label-row emerald">
            <Lightbulb size={15} />
            <span>SOLUTION &amp; APPROACH</span>
          </div>
          <p>{summary.solution}</p>
        </article>
      </div>

      <div className="proj-bottom-grid">
        <div className="proj-subcard">
          <div className="proj-label-row cyan">
            <CheckCircle2 size={15} />
            <span>KEY FEATURES &amp; USE CASES</span>
          </div>
          {summary.keyFeatures.length ? (
            <ul className="proj-feature-list">
              {summary.keyFeatures.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="lab-small">No feature list extracted from README or manifests.</p>
          )}
        </div>

        <div className="proj-subcard">
          <div className="proj-label-row blue">
            <Layers3 size={15} />
            <span>TECH STACK</span>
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
    </section>
  );
}
