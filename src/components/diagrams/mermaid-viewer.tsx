"use client";
import { useEffect, useId, useState } from "react";
import mermaid from "mermaid";
import { Code2, Download, ShieldAlert } from "lucide-react";
import type { MermaidDiagramSpec } from "@/lib/intelligence/types";
import { Button } from "../ui/button";
import { downloadText } from "@/lib/reports";
import { useTheme } from "../theme-provider";

export function MermaidViewer({ diagrams }: { diagrams: MermaidDiagramSpec[] }) {
  const { theme } = useTheme();
  const [activeId, setActiveId] = useState(diagrams[0]?.id ?? "");
  const [svg, setSvg] = useState<string>("");
  const [showSource, setShowSource] = useState(false);
  const [renderError, setRenderError] = useState("");
  const uid = useId().replace(/:/g, "");

  const active = diagrams.find((d) => d.id === activeId) ?? diagrams[0];

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    async function renderDiagram() {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "base",
          themeVariables:
            theme === "light"
              ? {
                  background: "#ffffff",
                  primaryColor: "#eff6ff",
                  primaryTextColor: "#14161a",
                  primaryBorderColor: "#2563eb",
                  lineColor: "#14161a",
                  secondaryColor: "#ecfdf5",
                  tertiaryColor: "#fff7ed",
                }
              : undefined,
        });
        const out = await mermaid.render(`mmd_${uid}_${active!.id}_${theme}`, active!.code);
        if (!cancelled) {
          setSvg(out.svg);
          setRenderError("");
        }
      } catch {
        if (!cancelled) {
          setRenderError(
            "Diagram preview could not be rendered; inspect raw Mermaid source below.",
          );
          setSvg("");
        }
      }
    }
    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [active, uid, theme]);

  if (!active) {
    return (
      <div className="dev-empty-box">
        No Mermaid flowcharts could be generated from the inspected files.
      </div>
    );
  }

  return (
    <div className="mermaid-panel">
      <div className="mermaid-tabs" role="tablist" aria-label="Flowchart views">
        {diagrams.map((diagram) => (
          <button
            key={diagram.id}
            role="tab"
            aria-selected={diagram.id === active.id}
            className={diagram.id === active.id ? "active" : ""}
            onClick={() => setActiveId(diagram.id)}
          >
            {diagram.title}
          </button>
        ))}
      </div>

      <div className="mermaid-meta">
        <div>
          <strong>{active.title}</strong>
          <p>{active.summary}</p>
        </div>
        <div className="mermaid-actions">
          <span className={`conf-badge conf-${active.confidence}`}>
            {active.confidence} confidence · {active.evidenceCount} evidence items
          </span>
          <Button variant="ghost" size="sm" onClick={() => setShowSource((v) => !v)}>
            <Code2 size={14} />
            {showSource ? "Hide source" : "Mermaid source"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadText(active.code, `devlens-${active.id}.mmd`, "text/plain;charset=utf-8")
            }
          >
            <Download size={14} />
            .mmd
          </Button>
          {svg && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadText(svg, `devlens-${active.id}.svg`, "image/svg+xml;charset=utf-8")
              }
            >
              <Download size={14} />
              .svg
            </Button>
          )}
        </div>
      </div>

      {renderError && (
        <div className="warning-banner">
          <ShieldAlert size={15} /> {renderError}
        </div>
      )}

      {showSource || !svg ? (
        <pre className="mermaid-source">
          <code>{active.code}</code>
        </pre>
      ) : (
        <div
          className="mermaid-canvas"
          role="img"
          aria-label={active.title}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}

      <div className="mermaid-limits">
        <strong>Evidence scope &amp; limitations:</strong>
        <ul>
          {active.limitations.map((lim) => (
            <li key={lim}>{lim}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
