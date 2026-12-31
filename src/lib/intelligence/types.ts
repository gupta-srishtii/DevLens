import type { ImportEvidence } from "../impact/types";

export const INTELLIGENCE_LIMITS = {
  maxFiles: 50,
  maxFileBytes: 90_000,
  maxTotalBytes: 2_000_000,
  maxTreeFiles: 2_000,
  maxPathDepth: 14,
  maxDurationMs: 28_000,
} as const;

export type BranchOption = {
  name: string;
  isDefault: boolean;
};

export type ManifestInfo = {
  path: string;
  ecosystem: "node" | "python" | "rust" | "go" | "other";
  packageManager?: string;
  name?: string;
  version?: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  scripts: Record<string, string>;
  parseError?: string;
};

export type ExtractedSymbol = {
  name: string;
  kind: "function" | "class" | "component" | "hook" | "type" | "const" | "route";
  exported: boolean;
  line: number;
  endLine: number;
  signature?: string;
};

export type FileRole =
  | "entrypoint"
  | "page"
  | "api-route"
  | "component"
  | "hook"
  | "service"
  | "lib"
  | "model"
  | "config"
  | "test"
  | "style"
  | "doc"
  | "manifest"
  | "other";

export type DetectedRoute = {
  method: string;
  path: string;
  file: string;
  line: number;
  framework: string;
};

export type FileIntelligence = {
  path: string;
  sha: string;
  size: number;
  language: string;
  role: FileRole;
  status: "analyzed" | "excluded" | "unsupported" | "unavailable";
  reason: string;
  purpose: string;
  simpleExplanation: string;
  technicalExplanation: string;
  symbols: ExtractedSymbol[];
  imports: ImportEvidence[];
  importedBy: string[];
  relatedTests: string[];
  linesOfCode?: number;
  diagnostics: string[];
};

export type ArchitectureLayer =
  "frontend" | "api" | "backend" | "database" | "auth" | "config" | "tests" | "shared";

export type ArchitectureNode = {
  id: string;
  label: string;
  layer: ArchitectureLayer;
  paths: string[];
  description: string;
  evidence: string[];
  confidence: "high" | "medium" | "low";
};

export type ArchitectureEdge = {
  id: string;
  from: string;
  to: string;
  label: string;
  kind: "imports" | "calls" | "renders" | "persists" | "guards";
  evidence: string[];
};

export type MermaidDiagramSpec = {
  id: string;
  title: string;
  kind: "architecture" | "api-flow" | "execution-flow" | "sequence";
  code: string;
  summary: string;
  confidence: "high" | "medium" | "low";
  limitations: string[];
  evidenceCount: number;
};

export type AiCitation = {
  path: string;
  lineRange?: string;
  claim: string;
};

export type AiExplanationResult =
  | {
      status: "ready";
      provider: string;
      model: string;
      beginnerSummary: string;
      technicalSummary: string;
      architectureWalkthrough: string;
      keyFlows: string[];
      citations: AiCitation[];
    }
  | {
      status: "unconfigured" | "skipped-private" | "unavailable";
      reason: string;
      guidance: string;
    };

export type TechBadge = {
  label: string;
  category: "language" | "framework" | "database" | "auth" | "testing" | "tooling";
  evidence: string;
};

export type ProjectFlowStage = {
  id: string;
  title: string;
  subtitle: string;
  layer: "frontend" | "api" | "services" | "data" | "external";
  files: string[];
  summary: string;
};

export type ProjectReadingStep = {
  path: string;
  label: string;
  reason: string;
};

export type ProjectSummary = {
  whatIsIt: string;
  problemStatement: string;
  solution: string;
  howItWorks: string;
  keyFeatures: string[];
  techStack: TechBadge[];
  flowStages: ProjectFlowStage[];
  startReadingHere: ProjectReadingStep[];
  citations: string[];
  confidence?: "high" | "medium" | "low";
  confidenceReason?: string;
};

export type AdvisorImprovement = {
  id: string;
  priority: "high" | "medium" | "low";
  area: "tests" | "architecture" | "reliability" | "ci-dx" | "security";
  title: string;
  rationale: string;
  evidenceFiles: string[];
  actionStep: string;
};

export type AdvisorFeatureIdea = {
  id: string;
  title: string;
  fitReason: string;
  targetStack: string;
  complexity: "Quick Win" | "Medium" | "Deep Build";
  implementationPrompt: string;
};

export type LearningRoadmapTier = {
  level: "Beginner" | "Intermediate" | "Architecture";
  goal: string;
  files: { path: string; why: string }[];
};

export type AdvisorReport = {
  improvements: AdvisorImprovement[];
  nextFeatures: AdvisorFeatureIdea[];
  learningRoadmap: LearningRoadmapTier[];
  evidenceSummary: string;
};

export type IntelligenceSnapshot = {
  version: 2;
  repository: string;
  description: string | null;
  defaultBranch: string;
  branch: string;
  branches: BranchOption[];
  commitSha: string;
  fetchedAt: string;
  isPrivate: boolean;
  htmlUrl: string;
  stars: number;
  forks: number;
  projectSummary: ProjectSummary;
  readmeSummary: {
    path: string;
    words: number;
    headings: string[];
    excerpt: string;
  } | null;
  languages: { name: string; bytes: number; percentage: number; color: string }[];
  frameworks: { name: string; category: string; evidence: string }[];
  manifests: ManifestInfo[];
  lockfiles: string[];
  entryPoints: string[];
  apiRoutes: DetectedRoute[];
  configFiles: string[];
  testFiles: string[];
  files: FileIntelligence[];
  edges: {
    from: string;
    to: string;
    specifier: string;
    line: number;
    kind: string;
    typeOnly: boolean;
  }[];
  architecture: {
    layers: ArchitectureLayer[];
    nodes: ArchitectureNode[];
    edges: ArchitectureEdge[];
    summary: string;
    databaseSignals: string[];
    authSignals: string[];
    confidenceNote: string;
  };
  diagrams: MermaidDiagramSpec[];
  aiExplanation: AiExplanationResult;
  coverage: {
    treeFiles: number;
    listedFiles: number;
    eligibleFiles: number;
    analyzedFiles: number;
    fetchedBytes: number;
    treeTruncated: boolean;
    partial: boolean;
  };
  limits: typeof INTELLIGENCE_LIMITS;
  warnings: string[];
};
