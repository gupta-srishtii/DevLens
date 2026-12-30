import Link from "next/link";
import { Github, Lightbulb, Play, Stethoscope, Workflow } from "lucide-react";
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
        <section className="hero hero-compact section-wrap" id="explore">
          <Reveal className="hero-copy">
            <div className="hero-eyebrow">
              <span className="eyebrow-line" /> VISUAL CODEBASE EXPLAINER &amp; FLOW STUDIO
            </div>
            <h1 className="hero-title-clean">
              Understand any codebase.
              <br />
              <span className="hero-code-word">
                See how it runs<span className="cyan-period">.</span>
              </span>
            </h1>
            <p className="hero-sub-clean">
              Paste a GitHub repository URL to get a human-readable Problem &amp; Solution story,
              animated request flowchart, drawable architecture canvas, and Repo Doctor health check
              — no account required.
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

            <div className="impact-hero-actions">
              <Button asChild>
                <Link href="/demo">
                  <Play />
                  Try Interactive Studio
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/health">
                  <Stethoscope />
                  Open Repo Doctor
                </Link>
              </Button>
            </div>
          </Reveal>

          <Reveal className="hero-visual" delay={0.08}>
            <ArchitecturePreview />
          </Reveal>
        </section>

        <section className="section-wrap minimal-pillars">
          <Reveal className="dev-pillars" delay={0.05}>
            <article className="dev-pillar-card tint-blue">
              <div className="pillar-row-head">
                <Workflow size={18} />
                <h2>Story &amp; Drawable Canvas</h2>
              </div>
              <p>
                Plain-English overview, step-by-step Play/Pause execution explainer, sticky notes,
                custom arrows, learning path highlight, and PNG/SVG/JSON export.
              </p>
              <Link href="/demo" className="lab-source-link" style={{ marginBlock: "auto 0" }}>
                Launch interactive demo →
              </Link>
            </article>

            <article className="dev-pillar-card tint-green">
              <div className="pillar-row-head">
                <Lightbulb size={18} />
                <h2>Upgrade &amp; Ideas Advisor</h2>
              </div>
              <p>
                Identifies missing tests, oversized modules, and next high-value features with
                copyable implementation prompts and a 3-tier reading roadmap.
              </p>
              <Link href="/demo" className="lab-source-link" style={{ marginBlock: "auto 0" }}>
                Inspect advisor output →
              </Link>
            </article>

            <article className="dev-pillar-card tint-coral">
              <div className="pillar-row-head">
                <Stethoscope size={18} />
                <h2>Repo Doctor &amp; Compare</h2>
              </div>
              <p>
                Detects circular imports, tracked .env secrets, failing npm scripts, and broken
                imports — plus honest side-by-side repository comparison.
              </p>
              <div style={{ display: "flex", gap: 14, marginTop: "auto" }}>
                <Link href="/health" className="lab-source-link" style={{ marginBlock: 0 }}>
                  Repo Doctor →
                </Link>
                <Link href="/compare" className="lab-source-link" style={{ marginBlock: 0 }}>
                  Compare repos →
                </Link>
              </div>
            </article>
          </Reveal>
        </section>
      </main>
      <footer className="landing-footer section-wrap">
        <Brand />
        <p>Story-first codebase intelligence. Visual flow canvas. Zero fake metrics.</p>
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
