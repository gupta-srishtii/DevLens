import type { ImpactSelection, ImpactSnapshot } from "./types";
import { IMPACT_LIMITS } from "./types";

export function selectImpact(snapshot: ImpactSnapshot, selected: string[]): ImpactSelection {
  const known = new Set(snapshot.nodes.map((node) => node.path));
  const roots = [...new Set(selected)].filter((path) => known.has(path));
  const visited = new Set(roots);
  const reverse = new Map<string, string[]>();
  for (const edge of snapshot.edges)
    reverse.set(edge.to, [...(reverse.get(edge.to) ?? []), edge.from]);
  const queue = roots.map((path) => ({ path, depth: 0, chain: [path] }));
  const affected: ImpactSelection["affected"] = [];
  let depthLimited = false;
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index]!;
    const dependents = reverse.get(current.path) ?? [];
    if (current.depth >= IMPACT_LIMITS.maxTraversalDepth) {
      if (dependents.some((path) => !visited.has(path))) depthLimited = true;
      continue;
    }
    for (const path of dependents) {
      if (visited.has(path)) continue;
      visited.add(path);
      const next = { path, depth: current.depth + 1, chain: [...current.chain, path] };
      queue.push(next);
      affected.push({ ...next, category: next.depth === 1 ? "direct" : "transitive" });
    }
  }
  const candidates: ImpactSelection["candidateTests"] = [];
  for (const node of snapshot.nodes) {
    if (!node.isTest || node.status !== "parsed") continue;
    const evidence = affected.find((item) => item.path === node.path);
    if (evidence)
      candidates.push({
        path: node.path,
        basis: "dependency-path",
        reason: `A recorded import path connects this test to a selected change (${evidence.depth} hop${evidence.depth === 1 ? "" : "s"}). This does not prove a failure.`,
      });
    else if (
      roots.some((root) => {
        const stem = root
          .split("/")
          .pop()!
          .replace(/\.[^.]+$/, "");
        const testStem = node.path
          .split("/")
          .pop()!
          .replace(/\.(?:test|spec)\.[^.]+$/, "");
        return stem !== "index" && stem === testStem;
      }) &&
      !roots.includes(node.path)
    )
      candidates.push({
        path: node.path,
        basis: "filename-heuristic",
        reason:
          "Matching source/test basename only. No dependency path was found; manually verify relevance.",
      });
  }
  return { roots, affected, candidateTests: candidates, depthLimited };
}
