"use client";
import { useState } from "react";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";
import { ProjectFlowchart } from "../diagrams/project-flowchart";
import { IntelligenceWorkspace } from "./intelligence-workspace";

export function DemoClient({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  const [mode, setMode] = useState<"easy" | "technical">("easy");

  return (
    <>
      <ProjectFlowchart snapshot={snapshot} mode={mode} onModeChange={setMode} />
      <IntelligenceWorkspace snapshot={snapshot} />
    </>
  );
}
