"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, FileCode2, GitBranch, ShieldCheck } from "lucide-react";

const TABS = [
  { id: "arch", label: "Architecture" },
  { id: "flow", label: "File Flow" },
  { id: "revival", label: "Revival & Guardian" },
] as const;

export function ArchitecturePreview() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("arch");

  return (
    <div className="arch-preview-card" aria-label="Interactive DevLens workspace preview">
      <div className="arch-preview-bar">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          <GitBranch size={14} />
          fixture/acme-commerce-app · Demo Preview
        </span>
        <div className="arch-preview-tabs" role="group" aria-label="Preview view">
          {TABS.map((t) => (
            <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="arch-preview-body">
        {tab === "arch" && (
          <>
            <div className="arch-layer-row">
              <div className="arch-layer-box">
                <span>FRONTEND LAYER</span>
                <strong>src/app/page.tsx</strong>
                <small>Renders OrderSummary component; verified AST import.</small>
              </div>
              <div className="arch-layer-box">
                <span>API LAYER</span>
                <strong>POST /api/orders</strong>
                <small>Calls calculateTotal() + saveOrder() service.</small>
              </div>
              <div className="arch-layer-box">
                <span>CORE LIB & TESTS</span>
                <strong>pricing.ts + pricing.test.ts</strong>
                <small>Shared domain math backed by direct unit test edge.</small>
              </div>
            </div>
            <p className="lab-small" style={{ margin: 0 }}>
              Every layer node is built from inspected manifests, route handlers, and static AST
              imports — never invented metrics.
            </p>
          </>
        )}

        {tab === "flow" && (
          <div style={{ display: "grid", gap: 10 }}>
            <div className="arch-layer-box">
              <span>SIMPLE EXPLANATION · src/lib/pricing.ts</span>
              <strong>Shared calculation helper</strong>
              <small>
                Exports <code>calculateTotal</code> (L1–L3). Imported by{" "}
                <code>OrderSummary.tsx</code>, <code>order-service.ts</code>, and{" "}
                <code>api/orders/route.ts</code>. Covered by <code>tests/pricing.test.ts</code>.
              </small>
            </div>
            <div className="arch-layer-box">
              <span>EXECUTION TRACE</span>
              <strong>page.tsx → OrderSummary.tsx → pricing.ts</strong>
              <small>
                Interactive React Flow & Mermaid diagrams export to .svg, .mmd, and .json.
              </small>
            </div>
          </div>
        )}

        {tab === "revival" && (
          <div style={{ display: "grid", gap: 10 }}>
            <div className="arch-layer-box">
              <span>
                <ShieldCheck size={12} style={{ display: "inline", marginRight: 5 }} />
                REPO REVIVAL & PUSH GUARDIAN
              </span>
              <strong>Evidence-backed diagnostics on every push & PR</strong>
              <small>
                Detects broken imports, missing/vulnerable packages, missing tests, and secret leaks
                — with inspectable suggested fixes and signed GitHub Check Runs.
              </small>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/health" className="lab-source-link" style={{ marginBlock: 0 }}>
                Open Repo Revival <ArrowRight size={13} />
              </Link>
              <Link href="/guardian" className="lab-source-link" style={{ marginBlock: 0 }}>
                Open Push Guardian <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        )}

        <Link
          href="/demo"
          className="impact-preview-footer"
          style={{ borderRadius: 6, border: "1px solid var(--dev-border)" }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <FileCode2 size={14} />
            Explore full interactive Repo Intelligence demo
          </span>
          <span>LABELED FIXTURE</span>
        </Link>
      </div>
    </div>
  );
}
