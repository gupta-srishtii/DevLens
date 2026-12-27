import Link from "next/link";
import {
  Activity,
  Bell,
  Braces,
  Check,
  FileSearch,
  GitCompareArrows,
  Github,
  Layers3,
  Lock,
  Play,
  ScanLine,
  Wrench,
} from "lucide-react";
import { Header } from "./navigation";
import { RepoInput } from "./repo-input";
import { Reveal } from "./reveal";
import { ArchitecturePreview } from "./workspace/architecture-preview";
import { Brand } from "./brand";
import { Button } from "./ui/button";

export function Landing() {
  return (
    <>
      <Header />
      <main id="main">
        <section className="hero section-wrap" id="explore">
          <Reveal className="hero-copy">
            <div className="hero-eyebrow">
              <span className="eyebrow-line" /> CODEBASE INTELLIGENCE & MAINTENANCE
            </div>
            <h1>
              Understand any codebase.
              <br />
              <span className="hero-code-word">
                Maintain every repository<span className="cyan-period">.</span>
              </span>
            </h1>
            <p className="hero-description">
              Paste a public GitHub URL to inspect interactive architecture diagrams, dependency
              graphs, and source-backed file explanations — or connect your GitHub account for
              private Repo Revival diagnostics and Push Guardian monitoring.
            </p>
            <div className="impact-hero-actions">
              <Button asChild>
                <Link href="/demo">
                  <Play />
                  Interactive demo
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/auth">
                  <Lock />
                  Connect GitHub
                </Link>
              </Button>
            </div>
            <div className="hero-tags">
              <span>
                <Check size={14} />
                Public analysis without login
              </span>
              <span>
                <Check size={14} />
                React Flow & Mermaid diagrams
              </span>
              <span>
                <Check size={14} />
                Evidence-backed diagnostics
              </span>
            </div>
          </Reveal>

          <Reveal className="hero-visual" delay={0.12}>
            <ArchitecturePreview />
          </Reveal>

          <Reveal className="hero-search" delay={0.18}>
            <div className="search-heading">
              <ScanLine size={16} />
              <span>Analyze any public GitHub repository by URL or owner/name:</span>
            </div>
            <RepoInput />
            <div className="try-repos">
              <span>TRY WITH</span>
              <Link href="/repo/vercel/next.js">vercel / next.js</Link>
              <Link href="/repo/facebook/react">facebook / react</Link>
              <Link href="/repo/oven-sh/bun">oven-sh / bun</Link>
            </div>
          </Reveal>
        </section>

        <div className="landing-divider section-wrap">
          <span>TWO WORKFLOWS. ONE DEVELOPER WORKSPACE.</span>
          <div />
          <Braces size={20} />
        </div>

        <section className="section-wrap features-section">
          <Reveal className="section-intro">
            <p className="eyebrow">CORE PLATFORM CAPABILITIES</p>
            <h2>
              Built for reading code
              <br />
              and keeping it healthy.
            </h2>
          </Reveal>

          <div className="dev-pillars">
            <article className="dev-pillar-card">
              <div className="feature-icon">
                <Layers3 />
              </div>
              <p className="eyebrow">PILLAR 01 · PUBLIC WITHOUT LOGIN</p>
              <h3>Repo Intelligence</h3>
              <p>
                Discover frameworks, manifests, entry points, API routes, and module dependencies.
                Explore interactive React Flow graphs, Mermaid execution & sequence flowcharts,
                syntax-highlighted previews, and beginner + technical explanations grounded in real
                line references.
              </p>
              <div className="dev-pillar-links">
                <Button size="sm" variant="outline" asChild>
                  <Link href="/demo">Explore workspace demo</Link>
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <Link href="/compare">Compare repositories</Link>
                </Button>
              </div>
            </article>

            <article className="dev-pillar-card">
              <div className="feature-icon">
                <Wrench />
              </div>
              <p className="eyebrow">PILLAR 02 · PUBLIC & AUTHORIZED PRIVATE REPOS</p>
              <h3>Repo Revival & Push Guardian</h3>
              <p>
                Connect your GitHub account with minimum permissions to diagnose broken imports,
                missing or vulnerable dependencies, missing tests, and secret leaks. Enable Push
                Guardian webhooks to scan new pushes and pull requests automatically.
              </p>
              <div className="dev-pillar-links">
                <Button size="sm" variant="outline" asChild>
                  <Link href="/health">Open Repo Revival</Link>
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <Link href="/guardian">
                    <Bell size={14} />
                    Push Guardian
                  </Link>
                </Button>
              </div>
            </article>
          </div>
        </section>

        <section className="section-wrap workflow-section">
          <Reveal className="workflow-copy">
            <span className="eyebrow">TRANSPARENT BY DESIGN</span>
            <h2>
              Every diagram and score
              <br />
              cites its source.
            </h2>
            <p>
              No fabricated AI claims, no unverified security badges, and no silent repository
              edits. All diagnostics, flowcharts, and reports state their exact scope and
              confidence.
            </p>
            <Button asChild variant="outline">
              <Link href="/methodology">
                <FileSearch />
                Inspect methodology
              </Link>
            </Button>
          </Reveal>
          <div className="workflow-steps">
            {[
              {
                icon: <Github />,
                title: "1. Discover & parse safely",
                text: "Bounded AST extraction and manifest parsing in memory — repository code is never executed.",
              },
              {
                icon: <Activity />,
                title: "2. Visualize real architecture",
                text: "Interactive React Flow graphs and Mermaid diagrams trace real routes, layers, and dependencies.",
              },
              {
                icon: <GitCompareArrows />,
                title: "3. Diagnose & guard continuously",
                text: "Run Repo Revival audits, compare repositories, download ZIPs, or monitor pushes via GitHub App webhooks.",
              },
            ].map((step) => (
              <Reveal key={step.title}>
                <article className="workflow-step">
                  <div>{step.icon}</div>
                  <section>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </section>
                </article>
              </Reveal>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer section-wrap">
        <Brand />
        <p>Understand any codebase. Maintain every repository.</p>
        <Link href="/methodology">Data & methodology</Link>
        <a
          href="https://github.com/gupta-srishtii/DevLens"
          aria-label="DevLens source on GitHub"
          target="_blank"
          rel="noreferrer"
        >
          <Github size={20} />
        </a>
      </footer>
    </>
  );
}
