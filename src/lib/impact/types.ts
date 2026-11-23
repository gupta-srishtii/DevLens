export const IMPACT_LIMITS = {
  maxFiles: 40,
  maxFileBytes: 80_000,
  maxTotalBytes: 1_500_000,
  maxTreeFiles: 1500,
  maxPathDepth: 12,
  maxImportsPerFile: 120,
  maxTraversalDepth: 12,
  maxDurationMs: 25_000,
} as const;

export type ImportKind = "import" | "re-export" | "require" | "dynamic-import" | "import-type";
export type ImportReference = {
  specifier: string;
  line: number;
  kind: ImportKind;
  typeOnly: boolean;
};
export type ImportEvidence = ImportReference & { target: string | null; reason: string };
export type ImpactFile = {
  path: string;
  sha: string;
  size: number;
  status: "parsed" | "excluded" | "unavailable" | "unsupported";
  reason: string;
  isTest: boolean;
};
export type ImpactNode = ImpactFile & { imports: ImportEvidence[]; diagnostics: string[] };
export type ImpactEdge = {
  from: string;
  to: string;
  specifier: string;
  line: number;
  kind: ImportKind;
  typeOnly: boolean;
};
export type ChangedFile = {
  path: string;
  previousPath?: string;
  status: string;
  additions: number;
  deletions: number;
};
export type PullRequestContext = {
  number: number;
  url: string;
  title: string;
  baseSha: string;
  headSha: string;
  changedFilesTotal: number;
  files: ChangedFile[];
  capped: boolean;
  note: string;
};
export type ImpactSnapshot = {
  version: 2;
  mode: "live" | "demo";
  repository: string;
  commitSha: string;
  branch: string;
  fetchedAt: string;
  files: ImpactFile[];
  nodes: ImpactNode[];
  edges: ImpactEdge[];
  warnings: string[];
  configuration: string[];
  coverage: {
    treeFiles: number;
    listedFiles: number;
    eligibleFiles: number;
    parsedFiles: number;
    fetchedBytes: number;
    treeTruncated: boolean;
    partial: boolean;
  };
  limits: typeof IMPACT_LIMITS;
  pullRequest: PullRequestContext | null;
};
export type AffectedFile = {
  path: string;
  depth: number;
  chain: string[];
  category: "direct" | "transitive";
};
export type ImpactSelection = {
  roots: string[];
  affected: AffectedFile[];
  candidateTests: {
    path: string;
    basis: "dependency-path" | "filename-heuristic";
    reason: string;
  }[];
  depthLimited: boolean;
};
