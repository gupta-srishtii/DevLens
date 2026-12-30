"use client";
import { useState } from "react";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { AnimatedFlowStage } from "../diagrams/animated-flow-stage";
import { ProjectFlowchart } from "../diagrams/project-flowchart";
import { AdvisorPanel } from "./advisor-panel";
import { IntelligenceWorkspace } from "./intelligence-workspace";

export function DemoClient({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  const [mode, setMode] = useState<"easy" | "technical">("easy");
  const [selectedPath, setSelectedPath] = useState<string>(
    () => snapshot.entryPoints[0] ?? snapshot.files[0]?.path ?? "",
  );

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <AnimatedFlowStage
        stages={snapshot.projectSummary.flowStages}
        selectedFile={selectedPath}
        onSelectFile={setSelectedPath}
      />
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
