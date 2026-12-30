import Link from "next/link";
import { Bell, Github, Layers3, Lock, Play, Wrench } from "lucide-react";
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
      <main id="main" className="fluid-stage">
        <div className="fluid-veil" aria-hidden="true" />
        <section className="hero hero-compact section-wrap" id="explore">
          <Reveal className="hero-copy">
            <div className="hero-eyebrow">
              <span className="eyebrow-line" /> CODEBASE INTELLIGENCE &amp; GUARDIAN
            </div>
            <h1 className="hero-title-clean">
              Understand any codebase.
              <br />
              <span className="hero-code-word">
                See how it runs<span className="cyan-period">.</span>
              </span>
            </h1>
            <p className="hero-sub-clean">
              Paste a public GitHub URL to get a plain-English project breakdown, color-coded
              execution flowchart, and interactive code map in seconds.
            </p>

            <div className="hero-search-inline">
              <RepoInput />
              <div className="try-repos">
                <span>QUICK TRY</span>
                <Link href="/repo/vercel/next.js">vercel/next.js</Link>
                <Link href="/repo/facebook/react">facebook/react</Link>
                <Link href="/repo/oven-sh/bun">oven-sh/bun</Link>
              </div>
            </div>

            <div className="impact-hero-actions" style={{ marginBlock: "18px 0" }}>
              <Button asChild>
                <Link href="/demo">
                  <Play />
                  Try Interactive Demo
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/auth">
                  <Lock />
                  Connect GitHub
                </Link>
              </Button>
            </div>
          </Reveal>

          <Reveal className="hero-visual" delay={0.1}>
            <ArchitecturePreview />
          </Reveal>
        </section>

        <section className="section-wrap minimal-pillars">
          <Reveal className="dev-pillars" delay={0.05}>
            <article className="dev-pillar-card fluid-card">
              <div className="pillar-row-head">
                <Layers3 size={18} />
                <h2>Explain the Project First</h2>
                <span className="sev-badge">No login</span>
              </div>
              <p>
                Problem statement, solution, key features, and a color-coded React Flow execution
                diagram backed by real files.
              </p>
              <div className="dev-pillar-links">
                <Link href="/demo" className="lab-source-link" style={{ marginBlock: 0 }}>
                  Explore workspace →
                </Link>
                <Link href="/compare" className="lab-source-link" style={{ marginBlock: 0 }}>
                  Compare repos →
                </Link>
              </div>
            </article>

            <article className="dev-pillar-card fluid-card">
              <div className="pillar-row-head">
                <Wrench size={18} />
                <h2>Repo Revival &amp; Guardian</h2>
                <span className="sev-badge">Public &amp; Private</span>
              </div>
              <p>
                Diagnose broken imports, dependency risks, and secret leaks — plus Push Guardian
                alerts on PRs.
              </p>
              <div className="dev-pillar-links">
                <Link href="/health" className="lab-source-link" style={{ marginBlock: 0 }}>
                  Repo Revival →
                </Link>
                <Link href="/guardian" className="lab-source-link" style={{ marginBlock: 0 }}>
                  <Bell size={13} />
                  Push Guardian →
                </Link>
              </div>
            </article>
          </Reveal>
        </section>
      </main>
      <footer className="landing-footer section-wrap">
        <Brand />
        <p>Understand any codebase. Maintain every repository.</p>
        <Link href="/methodology">Methodology</Link>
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
