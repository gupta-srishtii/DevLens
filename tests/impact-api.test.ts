// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import { analyzeImpact } from "@/lib/impact/github";
import { GET } from "@/app/api/impact/route";
import { github } from "@/lib/github/client";
import { z } from "zod";
import { repo } from "./fixtures";

const ref = { owner: "octocat", repo: "hello-world", fullName: "octocat/hello-world" };
let sequence = 0;
function setup(
  options: {
    files?: Record<string, string>;
    failure?: string;
    truncated?: boolean;
    private?: boolean;
    prMoves?: boolean;
    huge?: boolean;
  } = {},
) {
  const commitSha = (++sequence).toString(16).padStart(40, "0");
  const treeSha = "a".repeat(40);
  const sources = options.files ?? {
    "src/core.ts": "export const value = 1;",
    "src/app.ts": "import { value } from './core'; export { value };",
    "tests/core.test.ts": "import { value } from '../src/core'; export { value };",
  };
  const tree = Object.entries(sources).map(([path, text], index) => ({
    path,
    type: "blob",
    mode: "100644",
    sha: (index + 10).toString(16).padStart(40, "b"),
    size: options.huge ? 90_000 : Buffer.byteLength(text),
  }));
  let prCalls = 0;
  const fetcher = vi.fn(async (url: string) => {
    const path = new URL(url).pathname.replace("/repos/octocat/hello-world", "");
    let body: unknown;
    let status = 200;
    let headers = {};
    if (options.failure && path.includes(options.failure)) {
      status = 429;
      body = {};
      headers = { "retry-after": "60" };
    } else if (path === "") body = { ...repo, private: options.private ?? false };
    else if (path.startsWith("/git/ref/")) body = { object: { sha: commitSha } };
    else if (path.startsWith("/git/commits/")) body = { tree: { sha: treeSha } };
    else if (path.startsWith("/git/trees/")) body = { truncated: options.truncated ?? false, tree };
    else if (path.startsWith("/git/blobs/")) {
      const entry = tree.find((file) => file.sha === path.split("/").pop());
      body = entry
        ? {
            sha: entry.sha,
            size: entry.size,
            content: Buffer.from(sources[entry.path]!).toString("base64"),
            encoding: "base64",
          }
        : {};
      if (!entry) status = 404;
    } else if (path === "/pulls/12/files")
      body = [
        { filename: "src/core.ts", status: "modified", additions: 1, deletions: 1 },
        { filename: "src/new.ts", status: "added", additions: 3, deletions: 0 },
      ];
    else if (path === "/pulls/12") {
      prCalls++;
      body = {
        number: 12,
        title: "Change the core",
        html_url: "https://github.com/octocat/hello-world/pull/12",
        changed_files: 102,
        base: { sha: commitSha, repo: { full_name: ref.fullName, private: false } },
        head: { sha: options.prMoves && prCalls > 1 ? "c".repeat(40) : "d".repeat(40) },
      };
    } else {
      status = 404;
      body = {};
    }
    return new Response(JSON.stringify(body), { status, headers });
  });
  vi.stubGlobal("fetch", fetcher);
  return { fetcher, commitSha };
}
afterEach(() => vi.unstubAllGlobals());

describe("bounded GitHub impact analysis", () => {
  it("pins tree and blobs to a commit and builds source-backed edges", async () => {
    const { commitSha, fetcher } = setup();
    const snapshot = await analyzeImpact(ref);
    expect(snapshot.commitSha).toBe(commitSha);
    expect(snapshot.coverage.parsedFiles).toBe(3);
    expect(snapshot.edges).toHaveLength(2);
    expect(
      fetcher.mock.calls.every(([url]) => url.startsWith("https://api.github.com/repos/")),
    ).toBe(true);
    expect(snapshot.files.every((file) => file.sha.length === 40)).toBe(true);
  });
  it("reuses complete parsed results only after checking public metadata and commit identity", async () => {
    const { fetcher } = setup();
    await analyzeImpact(ref);
    const first = fetcher.mock.calls.length;
    await analyzeImpact(ref);
    expect(fetcher.mock.calls.length - first).toBe(2);
  });
  it("rejects private repositories before source retrieval", async () => {
    const { fetcher } = setup({ private: true });
    await expect(analyzeImpact(ref)).rejects.toMatchObject({ code: "PRIVATE_REPOSITORY" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("exposes partial rate-limited retrieval without inventing edges", async () => {
    setup({ failure: "/git/blobs/" });
    const snapshot = await analyzeImpact(ref);
    expect(snapshot.coverage.partial).toBe(true);
    expect(snapshot.edges).toEqual([]);
    expect(snapshot.warnings.join(" ")).toContain("rate limit");
  });
  it("reports truncated trees and excludes large source files", async () => {
    setup({ truncated: true, huge: true });
    const snapshot = await analyzeImpact(ref);
    expect(snapshot.coverage.treeTruncated).toBe(true);
    expect(snapshot.coverage.parsedFiles).toBe(0);
    expect(snapshot.files[0]?.reason).toContain("80 KB");
  });
  it("bounds source count and can prioritize a previously omitted focus file", async () => {
    const files = Object.fromEntries(
      Array.from({ length: 50 }, (_, index) => [
        `src/file${String(index).padStart(2, "0")}.ts`,
        "export const value = 1;",
      ]),
    );
    setup({ files });
    const snapshot = await analyzeImpact(ref, undefined, "src/file49.ts");
    expect(snapshot.coverage.parsedFiles).toBe(40);
    expect(snapshot.coverage.partial).toBe(true);
    expect(snapshot.nodes.find((file) => file.path === "src/file49.ts")?.status).toBe("parsed");
  });
  it("keeps unsupported languages visible without interpreting them", async () => {
    setup({ files: { "app.py": "import requests" } });
    const snapshot = await analyzeImpact(ref);
    expect(snapshot.nodes).toEqual([]);
    expect(snapshot.files[0]?.status).toBe("unsupported");
  });
  it("maps PR changes to base evidence and states the file-list cap", async () => {
    setup();
    const snapshot = await analyzeImpact(ref, 12);
    expect(snapshot.pullRequest?.files[0]?.status).toBe("modified");
    expect(snapshot.pullRequest?.capped).toBe(true);
    expect(snapshot.pullRequest?.note).toContain("base commit");
    expect(snapshot.commitSha).toBe(snapshot.pullRequest?.baseSha);
  });
  it("rejects a PR that changes during file-list retrieval", async () => {
    setup({ prMoves: true });
    await expect(analyzeImpact(ref, 12)).rejects.toMatchObject({ code: "PR_CHANGED" });
  });
  it("validates repository, PR and focus inputs before contacting GitHub", async () => {
    const { fetcher } = setup();
    const response = await GET(
      new Request("http://localhost/api/impact?repo=octocat/hello-world&focus=../secret"),
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects oversized streamed response bodies even without Content-Length", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ text: "x".repeat(500) }))),
    );
    await expect(github("/repos/a/b", z.unknown(), { maxBytes: 100 })).rejects.toMatchObject({
      code: "RESPONSE_TOO_LARGE",
    });
  });
});
