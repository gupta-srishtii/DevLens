import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/navigation";
import { DemoClient } from "@/components/workspace/demo-client";
import { createIntelligenceDemo } from "@/lib/intelligence/demo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Interactive Repo Intelligence Demo",
  description: "Explore a deterministic Next.js + Prisma fixture inside the DevLens workspace.",
};

export default function DemoPage() {
  const snapshot = createIntelligenceDemo();
  return (
    <AppShell repository={snapshot.repository}>
      <div className="workspace-title">
        <div>
          <p className="eyebrow">LABELED FIXTURE DEMO · NO LIVE METRICS</p>
          <h1>
            Interactive workspace tour<span className="cyan-period">.</span>
          </h1>
        </div>
        <Button variant="outline" asChild>
          <Link href="/">Analyze a live repository</Link>
        </Button>
      </div>
      <div className="proj-overview-card" style={{ marginBottom: 20 }}>
        <div className="proj-what-box">
          <div className="proj-label-row">
            <span>WHAT IS THIS DEMO PROJECT?</span>
          </div>
          <p>{snapshot.projectSummary.whatIsIt}</p>
        </div>
        <div className="proj-ps-grid">
          <div className="proj-subcard">
            <div className="proj-label-row amber">
              <span>PROBLEM STATEMENT</span>
            </div>
            <p>{snapshot.projectSummary.problemStatement}</p>
          </div>
          <div className="proj-subcard">
            <div className="proj-label-row emerald">
              <span>SOLUTION &amp; APPROACH</span>
            </div>
            <p>{snapshot.projectSummary.solution}</p>
          </div>
        </div>
      </div>
      <DemoClient snapshot={snapshot} />
    </AppShell>
  );
}
