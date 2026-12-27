export type FindingSeverity = "critical" | "high" | "medium" | "low" | "info";
export type FindingStatus = "confirmed" | "potential" | "warning" | "suggestion";
export type DiagnosticCategory =
  | "imports"
  | "dependencies"
  | "tests"
  | "documentation"
  | "configuration"
  | "code-quality"
  | "security";

export type RevivalFinding = {
  id: string;
  severity: FindingSeverity;
  status: FindingStatus;
  category: DiagnosticCategory;
  title: string;
  filePath: string;
  line?: number;
  evidence: string;
  explanation: string;
  impact: string;
  recommendedFix: string;
  suggestedPatch?: string;
  confidence: "high" | "medium" | "low";
  detectionMethod: string;
};

export type CategoryScore = {
  category: DiagnosticCategory;
  label: string;
  score: number;
  findingCount: number;
  methodology: string;
};

export type RevivalReport = {
  version: 2;
  repository: string;
  branch: string;
  commitSha: string;
  analyzedAt: string;
  overallScore: number;
  categoryScores: CategoryScore[];
  findings: RevivalFinding[];
  counts: {
    confirmed: number;
    potential: number;
    warning: number;
    suggestion: number;
  };
  beforeAfter: {
    previousSha: string;
    previousAnalyzedAt: string;
    previousScore: number;
    scoreDelta: number;
  } | null;
  scopeNote: string;
};
