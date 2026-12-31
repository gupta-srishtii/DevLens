import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { makeAnalysis, makeIntelligenceSnapshot, files } from "../fixtures";

async function mockAnalysis(page: Page) {
  await page.route("**/api/analyze?*", (route) => {
    const name = new URL(route.request().url()).searchParams.get("repo") ?? "octocat/hello-world";
    const analysis = makeAnalysis();
    analysis.repository = {
      ...analysis.repository,
      full_name: name,
      name: name.split("/")[1]!,
      owner: { ...analysis.repository.owner, login: name.split("/")[0]! },
    };
    return route.fulfill({ json: analysis });
  });
  await page.route("**/api/intelligence?*", (route) => {
    const name = new URL(route.request().url()).searchParams.get("repo") ?? "octocat/hello-world";
    return route.fulfill({ json: makeIntelligenceSnapshot(name) });
  });
  await page.route("**/api/revival?*", (route) => {
    const name = new URL(route.request().url()).searchParams.get("repo") ?? "octocat/hello-world";
    return route.fulfill({
      json: {
        version: 2,
        repository: name,
        branch: "main",
        commitSha: "a".repeat(40),
        analyzedAt: new Date().toISOString(),
        overallScore: 84,
        categoryScores: [],
        findings: [
          {
            id: "doc-test-gap",
            severity: "medium",
            status: "warning",
            category: "tests",
            title: "Core service missing unit test",
            filePath: "src/services/order-service.ts",
            evidence: "0 tests imported src/services/order-service.ts",
            explanation: "Service has no direct test link.",
            impact: "Changes could regress silently.",
            recommendedFix: "Add tests/order-service.test.ts importing saveOrder.",
            confidence: "medium",
            detectionMethod: "Reverse dependency check",
          },
        ],
        counts: { confirmed: 0, potential: 0, warning: 1, suggestion: 0 },
        beforeAfter: null,
        scopeNote: "Fixture diagnostic report",
      },
    });
  });
  await page.route("**/api/files?*", (route) => {
    const path = new URL(route.request().url()).searchParams.get("path");
    return route.fulfill({
      json:
        path === "src"
          ? {
              kind: "directory",
              entries: [{ ...files[1]!, name: "index.ts", path: "src/index.ts" }],
              capped: false,
            }
          : {
              kind: "file",
              name: path,
              path,
              text: "export const answer = 42;",
              htmlUrl: "https://github.com/octocat/hello-world",
            },
    });
  });
}

test("landing validates input, toggles Obsidian Dark and Light themes, shows mascot, and fits viewport", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Understand any codebase/ }),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "DevLens mascot icon" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("textbox", { name: "GitHub repository URL or owner/name" })
    .fill("https://evil.com/a/b");
  await page.getByRole("button", { name: "Analyze repository" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: /Switch to light theme/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /Switch to dark theme/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("story-first workspace journey covers animated flow, drawable canvas, advisor, doctor, explorer, docs and export", async ({
  page,
}) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await mockAnalysis(page);
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "GitHub repository URL or owner/name" })
    .fill("octocat/hello-world");
  await page.getByRole("button", { name: "Analyze repository" }).click();

  await expect(page.getByRole("heading", { name: "Repository overview." })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("55 of 100 assessed points")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Follow a request packet across real modules" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /What hello-world builds/ })).toBeVisible();
  await expect(page.getByText("READ THESE 3 FILES FIRST")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Guided code tour: Hook to Next Moves" }),
  ).toBeVisible();

  // Exercise animated flow storyboard, sticky notes, learning trace, jargon tooltip, and scrolly chapters
  await page.getByRole("button", { name: "Next flow step" }).click();
  await expect(page.getByText("STEP 2 OF 3")).toBeVisible();
  await page.getByRole("button", { name: "Add Sticky Note" }).click({ timeout: 10000 });
  await expect(page.getByRole("textbox", { name: "Sticky note text" })).toBeVisible();
  await page.getByRole("button", { name: "Trace Learning Path" }).click();
  await expect(page.getByRole("button", { name: "Learning Path Traced" })).toBeVisible();
  await page.getByRole("button", { name: "AST" }).first().click();
  await expect(page.getByRole("note")).toBeVisible();
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.getByText("CHAPTER 02 / 05")).toBeVisible();

  // Check Advisor & Repo Doctor tabs
  await page.getByRole("tab", { name: "Upgrade & Ideas" }).click();
  await expect(page.getByText("What to improve, build next & study first")).toBeVisible();
  await page.getByRole("tab", { name: "Repo Doctor" }).click();
  await expect(page.getByText("Core service missing unit test")).toBeVisible();

  // Explorer, Docs, Issues/Telemetry & Report export
  await page.getByRole("tab", { name: "Code explorer" }).click();
  await page.getByRole("button", { name: "Expand src" }).click();
  await page.getByRole("button", { name: "Preview src/index.ts" }).click();
  await expect(page.getByText("export const answer = 42;")).toBeVisible();
  await page.getByRole("tab", { name: "Docs", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Installation", exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("tab", { name: "Activity & Telemetry" }).click();
  await expect(page.getByText("Improve documentation")).toBeVisible();
  await page.getByText("Export report", { exact: true }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Markdown report .md" }).click();
  expect((await downloading).suggestedFilename()).toBe("devlens-octocat-hello-world.md");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  expect(browserErrors).toEqual([]);
});

test("interactive demo, Repo Doctor, Push Guardian, and GitHub Auth pages render cleanly", async ({
  page,
}) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "Interactive workspace tour." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How this repository runs" })).toBeVisible();
  await page.getByRole("button", { name: "Technical Architecture" }).click();
  await page.getByRole("button", { name: "Easy Flowchart" }).click();
  await page.getByRole("tab", { name: "Architecture" }).click();
  await expect(page.getByRole("region", { name: "Interactive architecture graph" })).toBeVisible();
  await page.getByRole("tab", { name: "Code flow" }).click();
  await expect(page.getByRole("tab", { name: "System Architecture Map" })).toBeVisible();

  await page.goto("/health");
  await expect(page.getByRole("heading", { name: "Repository health & fixes." })).toBeVisible();

  await page.goto("/guardian");
  await expect(page.getByRole("heading", { name: "Push Guardian." })).toBeVisible();

  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "GitHub connection." })).toBeVisible();
});

test("comparison validates distinct projects and renders both sourced snapshots", async ({
  page,
}) => {
  await mockAnalysis(page);
  await page.goto("/compare");
  await page.getByLabel("Repository A CYAN").fill("octocat/hello-world");
  await page.getByLabel("Repository B VIOLET").fill("octocat/hello-world");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("two different");
  await page.getByLabel("Repository B VIOLET").fill("vercel/next.js");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(page.getByRole("heading", { name: "The same signals, side by side" })).toBeVisible();
  await expect(page).toHaveURL(/left=octocat%2Fhello-world&right=vercel%2Fnext.js/);
  await expect(page.getByText("55 of 100 assessed points")).toHaveCount(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
});

test("rate limits show actionable errors and recover on retry", async ({ page }) => {
  let failed = true;
  await page.route("**/api/analyze?*", (route) =>
    route.fulfill(
      failed
        ? {
            status: 429,
            json: {
              error: "Rate limit reached. Try again shortly.",
              code: "RATE_LIMITED",
              retryAt: "2026-11-22T06:00:00Z",
            },
          }
        : { json: makeAnalysis() },
    ),
  );
  await page.goto("/repo/octocat/hello-world");
  await expect(page.getByRole("heading", { name: "GitHub needs a breather." })).toBeVisible();
  failed = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Repository overview." })).toBeVisible({
    timeout: 15000,
  });
});

test("dashboard is accessible with keyboard navigation and reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockAnalysis(page);
  await page.goto("/repo/octocat/hello-world");
  await expect(page.getByRole("tab", { name: "Story & Canvas", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Story & Canvas", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Upgrade & Ideas", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
});

test("empty and partial snapshots retain honest unavailable states", async ({ page }) => {
  await page.route("**/api/analyze?*", (route) =>
    route.fulfill({
      json: makeAnalysis({
        languages: null,
        contributors: [],
        commits: [],
        activity: [],
        files: [],
        warnings: ["Languages: upstream unavailable."],
        readme: null,
      }),
    }),
  );
  await page.route("**/api/intelligence?*", (route) =>
    route.fulfill({ status: 404, json: { error: "Upstream unavailable" } }),
  );
  await page.goto("/repo/octocat/hello-world");
  await expect(
    page.getByText("Some sources are unavailable. This is a partial analysis."),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Activity & Telemetry", exact: true }).click();
  await expect(page.getByText("Languages unavailable")).toBeVisible();
  await expect(page.getByText("A quiet stretch").first()).toBeVisible();
  await page.getByRole("tab", { name: "Docs", exact: true }).click();
  await expect(page.getByText("No readable README returned")).toBeVisible();
});
