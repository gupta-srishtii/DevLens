import type {
  ArchitectureEdge,
  ArchitectureLayer,
  ArchitectureNode,
  DetectedRoute,
  FileIntelligence,
  ManifestInfo,
} from "./types";

/** Infers repository architecture layers, cross-layer edges, DB/Auth signals from actual inspected files. */
export function buildArchitectureModel(input: {
  files: FileIntelligence[];
  manifests: ManifestInfo[];
  apiRoutes: DetectedRoute[];
  edges: { from: string; to: string; kind: string }[];
}) {
  const analyzed = input.files.filter((f) => f.status === "analyzed");
  const layersMap = new Map<ArchitectureLayer, FileIntelligence[]>();
  const addLayerFile = (layer: ArchitectureLayer, file: FileIntelligence) => {
    layersMap.set(layer, [...(layersMap.get(layer) ?? []), file]);
  };

  for (const file of analyzed) {
    if (
      file.role === "page" ||
      file.role === "component" ||
      file.role === "hook" ||
      file.role === "style"
    ) {
      addLayerFile("frontend", file);
    } else if (file.role === "api-route") {
      addLayerFile("api", file);
    } else if (file.role === "model") {
      addLayerFile("database", file);
    } else if (file.role === "test") {
      addLayerFile("tests", file);
    } else if (file.role === "config" || file.role === "manifest") {
      addLayerFile("config", file);
    } else if (file.role === "service" || file.role === "entrypoint") {
      addLayerFile("backend", file);
    } else {
      addLayerFile("shared", file);
    }
  }

  // Detect DB & Auth signals strictly from manifests and actual imports
  const allDeps = new Set(
    input.manifests.flatMap((m) => [
      ...Object.keys(m.dependencies),
      ...Object.keys(m.devDependencies),
    ]),
  );
  const allImportSpecifiers = new Set(analyzed.flatMap((f) => f.imports.map((i) => i.specifier)));
  const allPaths = input.files.map((f) => f.path);

  const databaseSignals: string[] = [];
  if (
    allDeps.has("prisma") ||
    allDeps.has("@prisma/client") ||
    allPaths.some((p) => p.endsWith("schema.prisma"))
  ) {
    databaseSignals.push("Prisma ORM / schema detected");
  }
  if (allDeps.has("drizzle-orm") || allImportSpecifiers.has("drizzle-orm")) {
    databaseSignals.push("Drizzle ORM detected");
  }
  if (allDeps.has("mongoose") || allImportSpecifiers.has("mongoose")) {
    databaseSignals.push("MongoDB / Mongoose detected");
  }
  if (allDeps.has("pg") || allImportSpecifiers.has("pg")) {
    databaseSignals.push("PostgreSQL driver (pg) detected");
  }
  if (allDeps.has("@supabase/supabase-js") || allImportSpecifiers.has("@supabase/supabase-js")) {
    databaseSignals.push("Supabase client detected");
  }
  if (allDeps.has("sqlalchemy") || allImportSpecifiers.has("sqlalchemy")) {
    databaseSignals.push("SQLAlchemy ORM detected");
  }

  const authSignals: string[] = [];
  if (allDeps.has("next-auth") || allDeps.has("@auth/core")) {
    authSignals.push("Auth.js / NextAuth detected in manifest");
  }
  if (allDeps.has("@clerk/nextjs") || allDeps.has("lucia")) {
    authSignals.push("Dedicated auth provider package detected");
  }
  if (allPaths.some((p) => /\/auth\/|oauth|session|middleware\./i.test(p))) {
    authSignals.push("Authentication/session module paths present");
  }

  const layerDescriptions: Record<ArchitectureLayer, { label: string; desc: string }> = {
    frontend: {
      label: "Frontend UI & Pages",
      desc: "User-facing views, React components, and hooks.",
    },
    api: { label: "API Endpoints", desc: "HTTP route handlers exposing server endpoints." },
    backend: {
      label: "Backend & Services",
      desc: "Server orchestration, external API clients, and business services.",
    },
    database: {
      label: "Data Models & Persistence",
      desc: "Database schemas, ORM models, and storage adapters.",
    },
    auth: {
      label: "Authentication & Security",
      desc: "Session verification, OAuth, and access guards.",
    },
    shared: {
      label: "Core Libraries & Utilities",
      desc: "Pure analytical logic, validation schemas, and shared helpers.",
    },
    tests: {
      label: "Automated Tests",
      desc: "Unit, integration, and end-to-end verification suites.",
    },
    config: { label: "Configuration & Build", desc: "Toolchain, framework, and CI configuration." },
  };

  const nodes: ArchitectureNode[] = [];
  const fileToLayer = new Map<string, ArchitectureLayer>();

  for (const [layer, layerFiles] of layersMap) {
    if (!layerFiles.length) continue;
    for (const f of layerFiles) fileToLayer.set(f.path, layer);
    nodes.push({
      id: `layer-${layer}`,
      label: layerDescriptions[layer].label,
      layer,
      paths: layerFiles.map((f) => f.path),
      description: `${layerDescriptions[layer].desc} (${layerFiles.length} analyzed file${layerFiles.length === 1 ? "" : "s"}).`,
      evidence: layerFiles.slice(0, 5).map((f) => f.path),
      confidence: "high",
    });
  }

  if (databaseSignals.length && !layersMap.has("database")) {
    nodes.push({
      id: "layer-database",
      label: "External / Manifest Database",
      layer: "database",
      paths: allPaths.filter((p) => /prisma|drizzle|sql|schema/i.test(p)).slice(0, 5),
      description: databaseSignals.join("; "),
      evidence: databaseSignals,
      confidence: "medium",
    });
  }
  if (authSignals.length && !layersMap.has("auth")) {
    nodes.push({
      id: "layer-auth",
      label: "Authentication Signals",
      layer: "auth",
      paths: allPaths.filter((p) => /auth|session|oauth/i.test(p)).slice(0, 5),
      description: authSignals.join("; "),
      evidence: authSignals,
      confidence: "medium",
    });
  }

  const edgeAgg = new Map<
    string,
    { from: ArchitectureLayer; to: ArchitectureLayer; evidence: string[] }
  >();
  for (const edge of input.edges) {
    const fromLayer = fileToLayer.get(edge.from);
    const toLayer = fileToLayer.get(edge.to);
    if (!fromLayer || !toLayer || fromLayer === toLayer) continue;
    const key = `${fromLayer}->${toLayer}`;
    const existing = edgeAgg.get(key);
    if (existing) {
      if (existing.evidence.length < 5) existing.evidence.push(`${edge.from} -> ${edge.to}`);
    } else {
      edgeAgg.set(key, { from: fromLayer, to: toLayer, evidence: [`${edge.from} -> ${edge.to}`] });
    }
  }

  const edges: ArchitectureEdge[] = [...edgeAgg.values()].map((item) => ({
    id: `arch-${item.from}-${item.to}`,
    from: `layer-${item.from}`,
    to: `layer-${item.to}`,
    label: `imports (${item.evidence.length}+)`,
    kind: "imports",
    evidence: item.evidence,
  }));

  const layers = nodes.map((n) => n.layer);
  const summaryParts = [
    `Identified ${nodes.length} architectural layer(s) across ${analyzed.length} analyzed source files.`,
  ];
  if (input.apiRoutes.length) summaryParts.push(`Detected ${input.apiRoutes.length} API route(s).`);
  if (databaseSignals.length) summaryParts.push(`Database clues: ${databaseSignals.join(", ")}.`);
  if (authSignals.length) summaryParts.push(`Auth clues: ${authSignals.join(", ")}.`);

  return {
    layers,
    nodes,
    edges,
    summary: summaryParts.join(" "),
    databaseSignals,
    authSignals,
    confidenceNote:
      "Layers and edges are derived strictly from inspected files, manifests, and static AST imports. Unfetched files or runtime-only bindings are excluded.",
  };
}
