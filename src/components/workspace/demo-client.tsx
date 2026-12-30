"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { LoaderCircle } from "lucide-react";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { PacketStoryboard } from "../explainer/packet-storyboard";
import { ScrollyChapterDeck } from "../explainer/scrolly-chapters";
import { JargonGlossaryStrip } from "../explainer/jargon-tip";
import { AdvisorPanel } from "../advisor/advisor-panel";

const ProjectFlowchart = dynamic(
  () => import("../diagrams/project-flowchart").then((m) => m.ProjectFlowchart),
  {
    ssr: false,
    loading: () => (
      <div className="flowchart-loading-strip" role="status">
        <LoaderCircle size={16} className="spin" />
        <span>Loading interactive node canvas…</span>
      </div>
    ),
  },
);

const IntelligenceWorkspace = dynamic(
  () => import("./intelligence-workspace").then((m) => m.IntelligenceWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flowchart-loading-strip" role="status">
        <LoaderCircle size={16} className="spin" />
        <span>Loading 3-pane workspace &amp; Mermaid viewer…</span>
      </div>
    ),
  },
);

export function DemoClient({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  const [mode, setMode] = useState<"easy" | "technical">("easy");
  const [selectedPath, setSelectedPath] = useState<string>(
    () => snapshot.entryPoints[0] ?? snapshot.files[0]?.path ?? "",
  );

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <JargonGlossaryStrip intelligence={snapshot} />
      <PacketStoryboard
        stages={snapshot.projectSummary.flowStages}
        selectedFile={selectedPath}
        onSelectFile={setSelectedPath}
      />
      <ScrollyChapterDeck snapshot={snapshot} onSelectFile={setSelectedPath} />
      <ProjectFlowchart
        snapshot={snapshot}
        mode={mode}
        onModeChange={setMode}
        selectedPath={selectedPath}
        onSelectFile={setSelectedPath}
      />
      <AdvisorPanel snapshot={snapshot} onSelectFile={setSelectedPath} />
      <IntelligenceWorkspace snapshot={snapshot} />
    </div>
  );
}
