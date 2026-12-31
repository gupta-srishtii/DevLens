import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RepoInput } from "@/components/repo-input";
import { HealthPanel } from "@/components/health-panel";
import { LanguagesPanel } from "@/components/languages-panel";
import { IssuesPanel } from "@/components/issues-panel";
import { DocumentationPanel } from "@/components/documentation-panel";
import { ContributorsPanel } from "@/components/contributors-panel";
import { BentoOverview } from "@/components/explainer/bento-overview";
import { ScrollyChapterDeck } from "@/components/explainer/scrolly-chapters";
import { PacketStoryboard } from "@/components/explainer/packet-storyboard";
import { JargonTerm } from "@/components/explainer/jargon-tip";
import { Dashboard } from "@/components/dashboard";
import { makeAnalysis, makeIntelligenceSnapshot } from "./fixtures";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/repo/ChickenWings-0/Skyzic",
}));

describe("repository input", () => {
  it("displays accessible validation feedback", () => {
    render(<RepoInput />);
    fireEvent.click(screen.getByRole("button", { name: "Analyze repository" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
  });
  it("navigates to a normalized repository", () => {
    render(<RepoInput />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "https://github.com/vercel/next.js.git" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze repository" }));
    expect(push).toHaveBeenCalledWith("/repo/vercel/next.js");
  });
});
describe("analytical UI", () => {
  it("shows the maintenance denominator and expandable evidence", () => {
    render(<HealthPanel health={makeAnalysis().health} />);
    expect(screen.getByText("55 of 100 assessed points")).toBeVisible();
    expect(screen.getByText("README present")).toBeVisible();
  });
  it("shows unavailable languages without fictional percentages", () => {
    render(<LanguagesPanel analysis={makeAnalysis({ languages: null })} />);
    expect(screen.getByText("Languages unavailable")).toBeVisible();
    expect(screen.queryByText("0.0")).not.toBeInTheDocument();
  });
  it("filters contributors by login", () => {
    render(<ContributorsPanel analysis={makeAnalysis()} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Search contributors" }), {
      target: { value: "no-match" },
    });
    expect(screen.getByText("No matching contributors")).toBeVisible();
  });
  it("filters issues and preserves sample labels", () => {
    render(<IssuesPanel analysis={makeAnalysis()} />);
    expect(screen.getByText("Improve documentation")).toBeVisible();
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by status" }), {
      target: { value: "open" },
    });
    expect(screen.getByText("No matching entries")).toBeVisible();
    expect(screen.getByText("Issues in sample")).toBeVisible();
  });
  it("renders Markdown without executing embedded HTML", () => {
    const analysis = makeAnalysis();
    analysis.readme = {
      ...analysis.readme!,
      text: '# Hello\n<script>alert("x")</script>\n\n![badge](https://tracking.example/a.png)\n\n[unsafe](javascript:alert(1))',
    };
    const { container } = render(<DocumentationPanel analysis={analysis} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.getByText("View images on GitHub")).toBeVisible();
  });
});

describe("creative every-angle repo explainer components", () => {
  it("renders Bento visual overview with top-3 files and toggles plain-language jargon tooltips", () => {
    const analysis = makeAnalysis();
    const intel = makeIntelligenceSnapshot("octocat/hello-world");
    const onSelectFile = vi.fn();

    render(
      <BentoOverview
        analysis={analysis}
        intelligence={intel}
        mode="easy"
        onModeChange={vi.fn()}
        onSelectFile={onSelectFile}
      />,
    );

    expect(screen.getByText(/hello-world =/i)).toBeVisible();
    expect(screen.getByText("READ THESE 3 FILES FIRST")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /src\/app\/page\.tsx/ }));
    expect(onSelectFile).toHaveBeenCalledWith("src/app/page.tsx");

    render(<JargonTerm term="AST" whyHere="Test reason" />);
    const astBtn = screen.getAllByRole("button", { name: "AST" })[0]!;
    fireEvent.click(astBtn);
    expect(screen.getByRole("note")).toHaveTextContent(/Abstract Syntax Tree/i);
  });

  it("navigates through ScrollyChapterDeck chapters and PacketStoryboard steps", () => {
    const intel = makeIntelligenceSnapshot("octocat/hello-world");

    render(<ScrollyChapterDeck snapshot={intel} />);
    expect(screen.getByText(/CHAPTER 01 \/ 05/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next chapter" }));
    expect(screen.getByText(/CHAPTER 02 \/ 05/)).toBeVisible();

    render(<PacketStoryboard stages={intel.projectSummary.flowStages} />);
    expect(screen.getByText(/STEP 1 OF 3/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next flow step" }));
    expect(screen.getByText(/STEP 2 OF 3/)).toBeVisible();
  });

  it("ranks real manifests/dirs above boilerplate in BentoOverview fallback", () => {
    const analysis = makeAnalysis({
      files: [
        {
          name: ".gitignore",
          path: ".gitignore",
          type: "file",
          size: 20,
          html_url: null,
          sha: "1",
        },
        { name: "LICENSE", path: "LICENSE", type: "file", size: 900, html_url: null, sha: "2" },
        { name: "README.md", path: "README.md", type: "file", size: 120, html_url: null, sha: "3" },
        {
          name: "package.json",
          path: "package.json",
          type: "file",
          size: 90,
          html_url: null,
          sha: "4",
        },
        { name: "src", path: "src", type: "dir", size: 0, html_url: null, sha: "5" },
      ],
    });

    render(
      <BentoOverview analysis={analysis} intelligence={null} mode="easy" onModeChange={vi.fn()} />,
    );

    expect(screen.queryByRole("button", { name: /\.gitignore/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /LICENSE/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /package\.json/ })).toBeVisible();
    expect(screen.queryByText(/Structured on branch/i)).not.toBeInTheDocument();
  });

  it("shows rate-limit reset hint and structural diagram fallback on /api/intelligence 429", async () => {
    const analysis = makeAnalysis({
      files: [
        {
          name: ".gitignore",
          path: ".gitignore",
          type: "file",
          size: 20,
          html_url: null,
          sha: "1",
        },
        { name: "LICENSE", path: "LICENSE", type: "file", size: 900, html_url: null, sha: "2" },
        {
          name: "package.json",
          path: "package.json",
          type: "file",
          size: 90,
          html_url: null,
          sha: "3",
        },
        { name: "src", path: "src", type: "dir", size: 0, html_url: null, sha: "4" },
      ],
    });
    const originalFetch = globalThis.fetch;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string) => {
        if (String(input).includes("/api/analyze")) {
          return new Response(JSON.stringify(analysis), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            error: "GitHub API rate limit reached",
            code: "RATE_LIMITED",
            retryAt: "2026-12-31T08:00:00Z",
          }),
          { status: 429 },
        );
      }),
    );

    try {
      render(<Dashboard fullName="ChickenWings-0/Skyzic" />);
      expect(await screen.findByText(/GitHub AST rate limit reached/i)).toBeVisible();
      expect(screen.getByText(/Resets around/i)).toBeVisible();
      expect(screen.getAllByText(/Root Entrypoints & Manifests/i)[0]).toBeVisible();
      expect(screen.getByText("READ THESE 3 FILES FIRST")).toBeVisible();
    } finally {
      vi.stubGlobal("fetch", originalFetch);
    }
  });
});
