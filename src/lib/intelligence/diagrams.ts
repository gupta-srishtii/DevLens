import type {
  ArchitectureEdge,
  ArchitectureNode,
  DetectedRoute,
  FileIntelligence,
  MermaidDiagramSpec,
} from "./types";

function safeMermaidId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^(\d)/, "n_$1");
}

function safeMermaidLabel(raw: string): string {
  return raw
    .replace(/["`<>[\]{}|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 56);
}

/** Generates evidence-backed Mermaid diagrams with explicit confidence and limitations. */
export function buildMermaidDiagrams(input: {
  repository: string;
  nodes: ArchitectureNode[];
  archEdges: ArchitectureEdge[];
  files: FileIntelligence[];
  entryPoints: string[];
  apiRoutes: DetectedRoute[];
  fileEdges: { from: string; to: string; kind: string }[];
  partial: boolean;
}): MermaidDiagramSpec[] {
  const diagrams: MermaidDiagramSpec[] = [];

  // 1. Architecture Diagram
  if (input.nodes.length) {
    const lines = ["flowchart LR"];
    for (const node of input.nodes) {
      lines.push(
        `  ${safeMermaidId(node.id)}["${safeMermaidLabel(node.label)} (${node.paths.length})"]`,
      );
    }
    for (const edge of input.archEdges) {
      lines.push(
        `  ${safeMermaidId(edge.from)} -->|"${safeMermaidLabel(edge.label)}"| ${safeMermaidId(edge.to)}`,
      );
    }
    if (!input.archEdges.length && input.nodes.length > 1) {
      lines.push(`  %% No cross-layer static imports observed in bounded sample`);
    }
    diagrams.push({
      id: "architecture",
      title: "System Architecture Map",
      kind: "architecture",
      code: lines.join("\n"),
      summary: `Shows ${input.nodes.length} detected architectural layer(s) and ${input.archEdges.length} verified cross-layer dependency link(s).`,
      confidence: input.partial ? "medium" : "high",
      limitations: [
        "Layers are inferred from file paths, AST symbols, and manifest packages.",
        ...(input.partial ? ["Partial source budget reached; unfetched files are omitted."] : []),
      ],
      evidenceCount: input.nodes.reduce((sum, n) => sum + n.paths.length, 0),
    });
  }

  // 2. API Flowchart
  if (input.apiRoutes.length) {
    const lines = ["flowchart TD", '  Client["Client / Caller"]'];
    const shownRoutes = input.apiRoutes.slice(0, 12);
    const seenEdges = new Set<string>();
    for (const route of shownRoutes) {
      const routeId = safeMermaidId(`route_${route.method}_${route.path}`);
      const fileId = safeMermaidId(`file_${route.file}`);
      lines.push(`  ${routeId}["${safeMermaidLabel(`${route.method} ${route.path}`)}"]`);
      lines.push(`  ${fileId}["${safeMermaidLabel(route.file)}"]`);
      lines.push(`  Client --> ${routeId}`);
      lines.push(`  ${routeId} --> ${fileId}`);

      const outbound = input.fileEdges.filter((e) => e.from === route.file).slice(0, 4);
      for (const edge of outbound) {
        const targetId = safeMermaidId(`file_${edge.to}`);
        const edgeKey = `${fileId}->${targetId}`;
        if (seenEdges.has(edgeKey)) continue;
        seenEdges.add(edgeKey);
        lines.push(`  ${targetId}["${safeMermaidLabel(edge.to)}"]`);
        lines.push(`  ${fileId} -->|"${safeMermaidLabel(edge.kind)}"| ${targetId}`);
      }
    }
    diagrams.push({
      id: "api-flow",
      title: "API Route & Handler Flow",
      kind: "api-flow",
      code: lines.join("\n"),
      summary: `Maps ${shownRoutes.length} detected HTTP endpoint(s) to handler files and direct downstream modules.`,
      confidence: "high",
      limitations: [
        "Only statically recognized Next.js App Router and Express/Fastify/Python route patterns are shown.",
        "Middleware and runtime-registered routers may not appear.",
      ],
      evidenceCount: shownRoutes.length,
    });
  }

  // 3. Application Execution Flowchart
  const roots = input.entryPoints.length
    ? input.entryPoints.slice(0, 4)
    : input.files
        .filter((f) => f.status === "analyzed" && (f.role === "page" || f.role === "api-route"))
        .map((f) => f.path)
        .slice(0, 4);

  if (roots.length) {
    const lines = ["flowchart TD"];
    const visitedNodes = new Set<string>();
    const visitedEdges = new Set<string>();
    const queue = roots.map((r) => ({ path: r, depth: 0 }));

    while (queue.length && visitedNodes.size < 20) {
      const current = queue.shift()!;
      const curId = safeMermaidId(`exec_${current.path}`);
      if (!visitedNodes.has(current.path)) {
        visitedNodes.add(current.path);
        lines.push(`  ${curId}["${safeMermaidLabel(current.path)}"]`);
      }
      if (current.depth >= 2) continue;
      const deps = input.fileEdges.filter((e) => e.from === current.path).slice(0, 4);
      for (const dep of deps) {
        const depId = safeMermaidId(`exec_${dep.to}`);
        if (!visitedNodes.has(dep.to) && visitedNodes.size < 20) {
          visitedNodes.add(dep.to);
          lines.push(`  ${depId}["${safeMermaidLabel(dep.to)}"]`);
          queue.push({ path: dep.to, depth: current.depth + 1 });
        }
        const key = `${curId}->${depId}`;
        if (!visitedEdges.has(key) && visitedNodes.has(dep.to)) {
          visitedEdges.add(key);
          lines.push(`  ${curId} --> ${depId}`);
        }
      }
    }

    diagrams.push({
      id: "execution-flow",
      title: "Entry Point & Module Execution Flow",
      kind: "execution-flow",
      code: lines.join("\n"),
      summary: `Traces static module loading starting from ${roots.length} detected entry point(s) across up to 2 import hops.`,
      confidence: input.partial ? "medium" : "high",
      limitations: [
        "Represents static import reachability from entry files, not conditional runtime branching.",
      ],
      evidenceCount: visitedNodes.size,
    });
  }

  // 4. Sequence Diagram (derived from top API route or entry interaction)
  const seqLines = ["sequenceDiagram", "  participant User as Developer / Client"];
  const primaryRoute = input.apiRoutes[0];
  if (primaryRoute) {
    const handlerDeps = input.fileEdges.filter((e) => e.from === primaryRoute.file).slice(0, 3);
    seqLines.push(`  participant Route as ${safeMermaidLabel(primaryRoute.file)}`);
    for (const [idx, dep] of handlerDeps.entries()) {
      seqLines.push(`  participant Mod${idx} as ${safeMermaidLabel(dep.to)}`);
    }
    seqLines.push(`  User->>Route: ${primaryRoute.method} ${safeMermaidLabel(primaryRoute.path)}`);
    for (const [idx, dep] of handlerDeps.entries()) {
      seqLines.push(`  Route->>Mod${idx}: calls / imports (${safeMermaidLabel(dep.kind)})`);
      seqLines.push(`  Mod${idx}-->>Route: returns module result`);
    }
    seqLines.push(`  Route-->>User: HTTP Response`);

    diagrams.push({
      id: "sequence",
      title: "Representative Request Sequence",
      kind: "sequence",
      code: seqLines.join("\n"),
      summary: `Sequence derived from ${primaryRoute.method} ${primaryRoute.path} (${primaryRoute.file}) and its statically resolved dependencies.`,
      confidence: "medium",
      limitations: [
        "Illustrates static call chain structure of the primary detected API route rather than runtime execution timing.",
      ],
      evidenceCount: 1 + handlerDeps.length,
    });
  } else if (roots[0]) {
    const firstDeps = input.fileEdges.filter((e) => e.from === roots[0]).slice(0, 3);
    seqLines.push(`  participant Entry as ${safeMermaidLabel(roots[0])}`);
    for (const [idx, dep] of firstDeps.entries()) {
      seqLines.push(`  participant Dep${idx} as ${safeMermaidLabel(dep.to)}`);
    }
    seqLines.push(`  User->>Entry: invokes entry module`);
    for (const [idx] of firstDeps.entries()) {
      seqLines.push(`  Entry->>Dep${idx}: static dependency`);
    }
    seqLines.push(`  Entry-->>User: rendered output / result`);
    diagrams.push({
      id: "sequence",
      title: "Entry Module Interaction Sequence",
      kind: "sequence",
      code: seqLines.join("\n"),
      summary: `Sequence derived from entry point ${roots[0]} and ${firstDeps.length} direct local module(s).`,
      confidence: "medium",
      limitations: [
        "No HTTP API route was detected in analyzed coverage; sequence is anchored to the primary entry file.",
      ],
      evidenceCount: 1 + firstDeps.length,
    });
  }

  return diagrams;
}
