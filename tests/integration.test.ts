// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import { analyzeRepository } from "@/lib/github/analyze";
import { repositoryContents } from "@/lib/github/files";
import { GET as analyzeRoute } from "@/app/api/analyze/route";
import { GET as filesRoute } from "@/app/api/files/route";
import { GET as intelligenceRoute } from "@/app/api/intelligence/route";
import { clearPublicIntelligenceCache } from "@/lib/intelligence/github";
import { repo, commits, issues, files, user } from "./fixtures";

const ref = { owner: "octocat", repo: "hello-world", fullName: "octocat/hello-world" };
function mockGitHub(
  overrides: Record<
    string,
    { body: unknown; status?: number; headers?: Record<string, string> }
  > = {},
) {
  const resources: Record<
    string,
    { body: unknown; status?: number; headers?: Record<string, string> }
  > = {
    "": { body: repo },
    "/languages": { body: { TypeScript: 80, CSS: 20 } },
    "/commits": { body: commits },
    "/contributors": { body: [{ ...user, contributions: 50 }] },
    "/issues": {
      body: [
        ...issues,
        {
          ...issues[0]!,
          number: 99,
          pull_request: { url: "https://api.github.com/repos/a/b/pulls/99" },
        },
      ],
    },
    "/pulls": { body: [{ ...issues[0]!, merged_at: "2026-11-20T00:00:00Z" }] },
    "/contents": { body: files },
    "/readme": {
      body: {
        ...files[1]!,
        encoding: "base64",
        content: Buffer.from("# Test\n## Usage\nRun it.").toString("base64"),
      },
    },
    "/contents/.github/workflows": {
      body: [
        {
          name: "ci.yml",
          path: ".github/workflows/ci.yml",
          size: 5,
          type: "file",
          sha: "ci",
          html_url: null,
        },
      ],
    },
    ...overrides,
  };
  const fetcher = vi.fn(async (input: string) => {
    const path = new URL(input).pathname.replace("/repos/octocat/hello-world", "");
    const item = resources[path] ?? { body: {}, status: 404 };
    return new Response(JSON.stringify(item.body), {
      status: item.status ?? 200,
      headers: item.headers,
    });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
afterEach(() => {
  clearPublicIntelligenceCache();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("repository analysis integration", () => {
  it("assembles real API-shaped data, excludes PRs from issues and supplies scope", async () => {
    const fetcher = mockGitHub();
    const analysis = await analyzeRepository(ref);
    expect(fetcher).toHaveBeenCalledTimes(9);
    expect(analysis.issues).toHaveLength(1);
    expect(analysis.pulls).toHaveLength(1);
    expect(analysis.languages?.[0]?.percentage).toBe(80);
    expect(analysis.readme?.hasUsage).toBe(true);
    expect(analysis.warnings).toEqual([]);
    expect(analysis.scope.contributors).toContain("30");
  });
  it("preserves a partial snapshot and excludes failed health sources", async () => {
    mockGitHub({
      "/languages": { body: {}, status: 500 },
      "/contents": { body: {}, status: 500 },
      "/readme": { body: {}, status: 500 },
    });
    const analysis = await analyzeRepository(ref);
    expect(analysis.languages).toBeNull();
    expect(analysis.files).toBeNull();
    expect(analysis.readme).toBeNull();
    expect(analysis.warnings).toHaveLength(3);
    expect(analysis.health.available).toBe(55);
  });
  it("rejects private data before fetching any secondary resource", async () => {
    const fetcher = mockGitHub({ "": { body: { ...repo, private: true } } });
    await expect(analyzeRepository(ref)).rejects.toMatchObject({ code: "PRIVATE_REPOSITORY" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("does not treat a missing README as a successful signal", async () => {
    mockGitHub({ "/readme": { body: {}, status: 404 } });
    const analysis = await analyzeRepository(ref);
    expect(analysis.health.signals.find((signal) => signal.id === "readme")?.passed).toBe(false);
    expect(analysis.warnings).toEqual([]);
  });
  it("keeps empty repository sections empty while retaining metadata", async () => {
    mockGitHub({
      "/commits": { body: {}, status: 409 },
      "/contents": { body: {}, status: 404 },
      "/readme": { body: {}, status: 404 },
      "/languages": { body: {} },
    });
    const analysis = await analyzeRepository(ref);
    expect(analysis.repository.full_name).toBe(ref.fullName);
    expect(analysis.commits).toBeNull();
    expect(analysis.languages).toEqual([]);
  });
});
describe("file contents integration", () => {
  it("returns normalized directories", async () => {
    mockGitHub();
    const result = await repositoryContents(ref, "");
    expect(result.kind).toBe("directory");
  });
  it("decodes a small text file without interpreting HTML", async () => {
    mockGitHub({
      "/contents/README.md": {
        body: {
          ...files[1]!,
          encoding: "base64",
          content: Buffer.from("<script>alert(1)</script>").toString("base64"),
        },
      },
    });
    expect(await repositoryContents(ref, "README.md")).toMatchObject({
      kind: "file",
      text: "<script>alert(1)</script>",
    });
  });
  it("refuses binary and oversized previews", async () => {
    mockGitHub({
      "/contents/test.png": {
        body: {
          ...files[1]!,
          encoding: "base64",
          content: Buffer.from([0, 1, 2]).toString("base64"),
        },
      },
    });
    expect(await repositoryContents(ref, "test.png")).toMatchObject({ kind: "unsupported" });
    mockGitHub({ "/contents/big.txt": { body: { ...files[1]!, size: 100001 } } });
    expect(await repositoryContents(ref, "big.txt")).toMatchObject({ kind: "unsupported" });
  });
  it("rejects non-UTF-8 binary content even when it has no NUL byte", async () => {
    mockGitHub({
      "/contents/binary.dat": {
        body: {
          ...files[1]!,
          encoding: "base64",
          content: Buffer.from([255, 254, 253]).toString("base64"),
        },
      },
    });
    expect(await repositoryContents(ref, "binary.dat")).toMatchObject({ kind: "unsupported" });
  });
});
describe("API route contracts", () => {
  it("rejects invalid input without contacting GitHub", async () => {
    const fetcher = mockGitHub();
    const response = await analyzeRoute(
      new Request("http://localhost/api/analyze?repo=https://evil.com/a/b"),
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("validates paths before fetching any content", async () => {
    const fetcher = mockGitHub();
    const response = await filesRoute(
      new Request("http://localhost/api/files?repo=octocat/hello-world&path=../secret"),
    );
    expect(response.status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("returns a rate-limit status and retry header", async () => {
    mockGitHub({ "": { body: {}, status: 429, headers: { "retry-after": "120" } } });
    const response = await analyzeRoute(
      new Request("http://localhost/api/analyze?repo=octocat/hello-world"),
    );
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await response.json()).toMatchObject({ code: "RATE_LIMITED" });
  });
  it("returns a cacheable public snapshot with provenance", async () => {
    mockGitHub();
    const response = await analyzeRoute(
      new Request("http://localhost/api/analyze?repo=octocat/hello-world"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, max-age=60");
    expect(await response.json()).toMatchObject({
      repository: { private: false },
      cacheSeconds: 300,
    });
  });

  it("forwards server-side GITHUB_TOKEN to GitHub API in /api/files and /api/intelligence", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-server-pat");
    const sha40 = "a".repeat(40);
    const treeSha = "b".repeat(40);
    const blobSha = "c".repeat(40);
    const fetcher = vi.fn(async (input: string) => {
      const path = new URL(input).pathname.replace("/repos/octocat/hello-world", "");
      if (path === "") return new Response(JSON.stringify(repo), { status: 200 });
      if (path === "/contents/package.json") {
        return new Response(
          JSON.stringify({
            ...files[2]!,
            encoding: "base64",
            content: Buffer.from('{"name":"hello"}').toString("base64"),
          }),
          { status: 200 },
        );
      }
      if (path === "/branches")
        return new Response(JSON.stringify([{ name: "main" }]), { status: 200 });
      if (path === "/languages")
        return new Response(JSON.stringify({ TypeScript: 500 }), { status: 200 });
      if (path === "/readme") {
        return new Response(
          JSON.stringify({
            ...files[1]!,
            encoding: "base64",
            content: Buffer.from("# Hello\n\nDemo project.").toString("base64"),
          }),
          { status: 200 },
        );
      }
      if (path === "/git/ref/heads/main") {
        return new Response(JSON.stringify({ object: { sha: sha40 } }), { status: 200 });
      }
      if (path === `/git/commits/${sha40}`) {
        return new Response(JSON.stringify({ tree: { sha: treeSha } }), { status: 200 });
      }
      if (path === `/git/trees/${treeSha}`) {
        return new Response(
          JSON.stringify({
            truncated: false,
            tree: [{ path: "src/index.ts", type: "blob", mode: "100644", sha: blobSha, size: 22 }],
          }),
          { status: 200 },
        );
      }
      if (path === `/git/blobs/${blobSha}`) {
        return new Response(
          JSON.stringify({
            sha: blobSha,
            encoding: "base64",
            content: Buffer.from("export const ok = 1;").toString("base64"),
            size: 20,
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetcher);

    const filesRes = await filesRoute(
      new Request("http://localhost/api/files?repo=octocat/hello-world&path=package.json"),
    );
    expect(filesRes.status).toBe(200);

    const intelRes = await intelligenceRoute(
      new Request("http://localhost/api/intelligence?repo=octocat/hello-world"),
    );
    expect(intelRes.status).toBe(200);
    const intelBody = await intelRes.json();
    expect(intelBody.projectSummary.startReadingHere[0]?.path).toBe("src/index.ts");

    for (const [, init] of fetcher.mock.calls as unknown as [string, RequestInit][]) {
      expect((init?.headers as Record<string, string>)?.Authorization).toBe(
        "Bearer test-server-pat",
      );
    }
  });

  it("returns 429 with retryAt when uncached /api/intelligence is rate-limited, and serves stale cache when warm", async () => {
    mockGitHub({
      "": {
        body: {},
        status: 429,
        headers: { "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 120) },
      },
    });
    const coldRes = await intelligenceRoute(
      new Request("http://localhost/api/intelligence?repo=octocat/hello-world"),
    );
    expect(coldRes.status).toBe(429);
    const coldBody = await coldRes.json();
    expect(coldBody.code).toBe("RATE_LIMITED");
    expect(coldBody.retryAt).toBeTruthy();

    // Warm cache with a successful response, then verify 429 falls back cleanly to stale cache
    const sha40 = "a".repeat(40);
    const treeSha = "b".repeat(40);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        const path = new URL(input).pathname.replace("/repos/octocat/hello-world", "");
        if (path === "") return new Response(JSON.stringify(repo), { status: 200 });
        if (path === "/branches")
          return new Response(JSON.stringify([{ name: "main" }]), { status: 200 });
        if (path === "/languages")
          return new Response(JSON.stringify({ TypeScript: 500 }), { status: 200 });
        if (path === "/readme") return new Response("{}", { status: 404 });
        if (path === "/git/ref/heads/main") {
          return new Response(JSON.stringify({ object: { sha: sha40 } }), { status: 200 });
        }
        if (path === `/git/commits/${sha40}`) {
          return new Response(JSON.stringify({ tree: { sha: treeSha } }), { status: 200 });
        }
        if (path === `/git/trees/${treeSha}`) {
          return new Response(JSON.stringify({ truncated: false, tree: [] }), { status: 200 });
        }
        return new Response("{}", { status: 404 });
      }),
    );

    const warmRes = await intelligenceRoute(
      new Request("http://localhost/api/intelligence?repo=octocat/hello-world"),
    );
    expect(warmRes.status).toBe(200);

    mockGitHub({
      "": {
        body: {},
        status: 429,
        headers: { "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 120) },
      },
    });
    const staleRes = await intelligenceRoute(
      new Request("http://localhost/api/intelligence?repo=octocat/hello-world"),
    );
    expect(staleRes.status).toBe(200);
    const staleBody = await staleRes.json();
    expect(staleBody.warnings.join(" ")).toMatch(/serving cached public intelligence snapshot/i);
  });
});
