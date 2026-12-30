"use client";
import { useMemo, useState } from "react";
import { Check, Compass, Copy, FileCode2, Lightbulb, Sparkles, Wrench } from "lucide-react";
import { buildAdvisorReport } from "@/lib/intelligence/advisor";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { Button } from "../ui/button";
import { Panel } from "../ui/panel";

export function AdvisorPanel({
  snapshot,
  onSelectFile,
}: {
  snapshot: IntelligenceSnapshot;
  onSelectFile?: (path: string) => void;
}) {
  const report = useMemo(() => buildAdvisorReport(snapshot), [snapshot]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyPrompt(id: string, prompt: string) {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <section
      aria-label="AI Improvement and Next Features Advisor"
      style={{ display: "grid", gap: 18 }}
    >
      <div className="intel-toolbar" style={{ marginBottom: 0 }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>
            EVIDENCE-GROUNDED REPO ADVISOR
          </p>
          <strong style={{ fontSize: 16 }}>What to improve, build next &amp; study first</strong>
        </div>
        <span className="lab-small">{report.evidenceSummary}</span>
      </div>

      {snapshot.aiExplanation.status === "ready" && (
        <Panel title="AI Architecture Narrative" eyebrow="LIVE AI SUMMARY">
          <p style={{ margin: "0 0 8px", fontSize: 14 }}>
            <strong>Beginner recap:</strong> {snapshot.aiExplanation.beginnerSummary}
          </p>
          <p className="lab-small" style={{ margin: 0 }}>
            <strong>Technical recap:</strong> {snapshot.aiExplanation.technicalSummary}
          </p>
        </Panel>
      )}

      <div className="advisor-grid">
        <Panel
          title={`Concrete Improvements (${report.improvements.length})`}
          eyebrow="DETECTED GAPS"
        >
          {report.improvements.length ? (
            <div style={{ display: "grid", gap: 12 }}>
              {report.improvements.map((imp) => (
                <article key={imp.id} className="finding-card">
                  <div className="finding-head">
                    <span
                      className={`sev-badge sev-${imp.priority === "high" ? "high" : imp.priority === "medium" ? "medium" : "info"}`}
                    >
                      {imp.priority}
                    </span>
                    <span className="sev-badge">{imp.area}</span>
                    <strong>{imp.title}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: 13 }}>{imp.rationale}</p>
                  <p className="lab-small" style={{ margin: 0 }}>
                    <strong>Suggested action:</strong> {imp.actionStep}
                  </p>
                  {imp.evidenceFiles.length > 0 && (
                    <div className="rf-expanded-files" style={{ marginTop: 2 }}>
                      {imp.evidenceFiles.map((filePath) => (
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
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="dev-empty-box">
              <Wrench size={15} style={{ display: "inline", marginRight: 6 }} />
              No major structural gaps flagged inside the inspected coverage!
            </div>
          )}
        </Panel>

        <Panel
          title={`High-Value Features to Add Next (${report.nextFeatures.length})`}
          eyebrow="STACK-TAILORED IDEAS"
        >
          <div style={{ display: "grid", gap: 12 }}>
            {report.nextFeatures.map((idea) => (
              <article key={idea.id} className="finding-card">
                <div className="finding-head">
                  <span className="sev-badge">{idea.complexity}</span>
                  <strong>{idea.title}</strong>
                </div>
                <p style={{ margin: 0, fontSize: 13 }}>{idea.fitReason}</p>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <span className="lab-small">
                    <Sparkles size={12} style={{ display: "inline", marginRight: 4 }} />
                    Stack: {idea.targetStack}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => copyPrompt(idea.id, idea.implementationPrompt)}
                  >
                    {copiedId === idea.id ? <Check size={13} /> : <Copy size={13} />}
                    {copiedId === idea.id ? "Prompt copied" : "Copy build prompt"}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Recommended Learning Roadmap" eyebrow="READING ORDER">
        <div
          className="advisor-grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", marginBottom: 0 }}
        >
          {report.learningRoadmap.map((tier) => (
            <article key={tier.level} className="finding-card">
              <div className="finding-head">
                <Compass size={15} style={{ color: "var(--dev-violet)" }} />
                <strong>{tier.level}</strong>
              </div>
              <p className="lab-small" style={{ margin: 0 }}>
                {tier.goal}
              </p>
              <div style={{ display: "grid", gap: 8, marginTop: 4 }}>
                {tier.files.map((item) => (
                  <div key={item.path} style={{ display: "grid", gap: 2 }}>
                    <button
                      type="button"
                      className="rf-file-chip"
                      style={{ width: "fit-content" }}
                      onClick={() => onSelectFile?.(item.path)}
                    >
                      <FileCode2 size={12} />
                      {item.path}
                    </button>
                    <small className="lab-small">{item.why}</small>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
        <p className="lab-small" style={{ margin: "12px 0 0" }}>
          <Lightbulb size={13} style={{ display: "inline", marginRight: 5 }} />
          Click any file pill above to inspect its explanation and source code in the Story &amp;
          Canvas view.
        </p>
      </Panel>
    </section>
  );
}
