import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/navigation";
import { IntelligenceWorkspace } from "@/components/workspace/intelligence-workspace";
import { createIntelligenceDemo } from "@/lib/intelligence/demo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Interactive Repo Intelligence Demo",
  description:
    "Explore a deterministic Next.js + Prisma fixture inside the DevLens 3-pane workspace.",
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
      <IntelligenceWorkspace snapshot={snapshot} />
    </AppShell>
  );
}
