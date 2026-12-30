import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, FileCode2 } from "lucide-react";
import { AppShell } from "@/components/navigation";
import { DemoClient } from "@/components/workspace/demo-client";
import { createIntelligenceDemo } from "@/lib/intelligence/demo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Interactive Repo Intelligence Demo",
  description: "Explore a deterministic Next.js + Prisma fixture inside the DevLens Studio.",
};

export default function DemoPage() {
  const snapshot = createIntelligenceDemo();
  return (
    <AppShell repository={snapshot.repository}>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">LABELED FIXTURE DEMO · DETERMINISTIC AST ENGINE</p>
          <h1>
            Interactive workspace tour<span className="cyan-period">.</span>
          </h1>
        </div>
        <Button variant="outline" asChild>
          <Link href="/">Analyze a live repository</Link>
        </Button>
      </div>

      <section className="proj-overview-card" style={{ marginBottom: 18 }}>
        <div className="proj-what-box">
          <div className="proj-label-row">
            <span>WHAT IS THIS DEMO PROJECT?</span>
          </div>
          <p>{snapshot.projectSummary.whatIsIt}</p>
          <p className="lab-small" style={{ marginTop: 6 }}>
            <strong>How it runs:</strong> {snapshot.projectSummary.howItWorks}
          </p>
        </div>

        {snapshot.projectSummary.startReadingHere.length > 0 && (
          <div className="tldr-reading-path">
            <Compass size={16} style={{ color: "var(--dev-violet)", flexShrink: 0 }} />
            <strong>Start reading here:</strong>
            {snapshot.projectSummary.startReadingHere.map((step, idx) => (
              <span
                key={step.path}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                {idx > 0 && <ArrowRight size={13} style={{ color: "var(--dev-violet)" }} />}
                <span className="tldr-step-chip">
                  <FileCode2 size={12} />
                  {step.path}
                </span>
              </span>
            ))}
          </div>
        )}

        <div className="proj-ps-grid">
          <div className="proj-subcard ps-box">
            <div className="proj-label-row amber">
              <span>PROBLEM IT SOLVES</span>
            </div>
            <p>{snapshot.projectSummary.problemStatement}</p>
          </div>
          <div className="proj-subcard sol-box">
            <div className="proj-label-row emerald">
              <span>HOW IT SOLVES IT</span>
            </div>
            <p>{snapshot.projectSummary.solution}</p>
          </div>
        </div>
      </section>

      <DemoClient snapshot={snapshot} />
    </AppShell>
  );
}
