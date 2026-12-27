import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export type MonitoredRepoRecord = {
  repoFullName: string;
  ownerLogin: string;
  installationId: number | null;
  enabledByUserId: number;
  enabledByLogin: string;
  enabledAt: string;
  rules: {
    checkImports: boolean;
    checkSecrets: boolean;
    checkConfig: boolean;
    publishCheckRuns: boolean;
  };
};

export type GuardianFindingRecord = {
  severity: "critical" | "high" | "medium" | "low";
  status: "confirmed" | "potential" | "warning" | "suggestion";
  category: string;
  filePath: string;
  line?: number;
  evidence: string;
  explanation: string;
  recommendedFix: string;
};

export type GuardianScanEvent = {
  id: string;
  repoFullName: string;
  eventType: "push" | "pull_request" | "manual";
  deliveryId: string;
  branch: string;
  commitSha: string;
  prNumber?: number;
  conclusion: "success" | "action_required" | "neutral";
  summary: string;
  findings: GuardianFindingRecord[];
  checkRunUrl?: string;
  createdAt: string;
};

export type RevivalSnapshotRecord = {
  id: string;
  repoFullName: string;
  commitSha: string;
  overallScore: number | null;
  categoryScores: Record<string, number | null>;
  findingCounts: { confirmed: number; potential: number; warning: number; suggestion: number };
  createdAt: string;
};

type StoreData = {
  monitoredRepos: Record<string, MonitoredRepoRecord>;
  deliveries: Record<string, number>;
  guardianEvents: GuardianScanEvent[];
  revivalHistory: RevivalSnapshotRecord[];
};

function dataFilePath(): string {
  const base =
    process.env.DEVLENS_DATA_DIR?.trim() ||
    (process.env.VERCEL ? "/tmp/devlens-data" : path.join(process.cwd(), ".devlens-data"));
  if (!existsSync(base)) mkdirSync(base, { recursive: true });
  return path.join(base, "store.json");
}

function readStore(): StoreData {
  try {
    const file = dataFilePath();
    if (!existsSync(file)) {
      return { monitoredRepos: {}, deliveries: {}, guardianEvents: [], revivalHistory: [] };
    }
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<StoreData>;
    return {
      monitoredRepos: parsed.monitoredRepos ?? {},
      deliveries: parsed.deliveries ?? {},
      guardianEvents: Array.isArray(parsed.guardianEvents) ? parsed.guardianEvents : [],
      revivalHistory: Array.isArray(parsed.revivalHistory) ? parsed.revivalHistory : [],
    };
  } catch {
    return { monitoredRepos: {}, deliveries: {}, guardianEvents: [], revivalHistory: [] };
  }
}

function writeStore(data: StoreData) {
  const file = dataFilePath();
  writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

export function listMonitoredReposForUser(userId: number): MonitoredRepoRecord[] {
  const store = readStore();
  return Object.values(store.monitoredRepos).filter((item) => item.enabledByUserId === userId);
}

export function getMonitoredRepo(fullName: string): MonitoredRepoRecord | null {
  const store = readStore();
  return store.monitoredRepos[fullName.toLowerCase()] ?? null;
}

export function upsertMonitoredRepo(record: MonitoredRepoRecord) {
  const store = readStore();
  store.monitoredRepos[record.repoFullName.toLowerCase()] = record;
  writeStore(store);
}

export function removeMonitoredRepo(fullName: string, userId: number): boolean {
  const store = readStore();
  const key = fullName.toLowerCase();
  const existing = store.monitoredRepos[key];
  if (!existing || existing.enabledByUserId !== userId) return false;
  delete store.monitoredRepos[key];
  writeStore(store);
  return true;
}

/** Records a webhook delivery ID; returns false if already processed (replay protection). */
export function recordWebhookDelivery(deliveryId: string): boolean {
  const store = readStore();
  if (store.deliveries[deliveryId] !== undefined) return false;
  const now = Date.now();
  // Prune entries older than 24h and cap map size at 2000
  const entries = Object.entries(store.deliveries)
    .filter(([, ts]) => now - ts < 86_400_000)
    .slice(-1999);
  store.deliveries = Object.fromEntries([...entries, [deliveryId, now]]);
  writeStore(store);
  return true;
}

export function saveGuardianEvent(event: GuardianScanEvent) {
  const store = readStore();
  store.guardianEvents = [event, ...store.guardianEvents].slice(0, 200);
  writeStore(store);
}

export function listGuardianEvents(repoFullNames: string[]): GuardianScanEvent[] {
  const allowed = new Set(repoFullNames.map((n) => n.toLowerCase()));
  const store = readStore();
  return store.guardianEvents.filter((event) => allowed.has(event.repoFullName.toLowerCase()));
}

export function saveRevivalSnapshot(record: RevivalSnapshotRecord) {
  const store = readStore();
  store.revivalHistory = [record, ...store.revivalHistory].slice(0, 200);
  writeStore(store);
}

export function getLatestRevivalSnapshot(
  repoFullName: string,
  excludeSha?: string,
): RevivalSnapshotRecord | null {
  const store = readStore();
  return (
    store.revivalHistory.find(
      (item) =>
        item.repoFullName.toLowerCase() === repoFullName.toLowerCase() &&
        (!excludeSha || item.commitSha !== excludeSha),
    ) ?? null
  );
}
