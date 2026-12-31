import Link from "next/link";
import { Github, Play, Route, ShieldCheck, Stethoscope, Workflow } from "lucide-react";
import { Header } from "./navigation";
import { RepoInput } from "./repo-input";
import { Reveal } from "./reveal";
import { ArchitecturePreview } from "./workspace/architecture-preview";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { CursorSpotlight, MagneticControl, ParallaxStage } from "./shared/cursor-fx";
import { DevLensMascot } from "./shared/mascot";

export function Landing() {
  return (
    <>
      <Header />
      <CursorSpotlight className="fluid-stage">
        <section className="hero hero-diagram-led section-wrap" id="explore">
          <Reveal className="hero-copy">
            <div className="hero-eyebrow">
              <span className="eyebrow-line" /> DIAGRAM-FIRST CODEBASE INTELLIGENCE
            </div>
            <h1 className="hero-title-clean">
              Understand any codebase.
              <br />
              <span className="hero-code-word">
                See how it runs<span className="cyan-period">.</span>
              </span>
            </h1>
            <p className="hero-sub-clean">
              Paste a GitHub URL for live architecture diagrams, traceable reading paths, and Repo
              Doctor checks — zero setup required.
            </p>

            <div className="hero-search-inline">
              <RepoInput />
              <div className="try-repos">
                <span>TRY LIVE</span>
                <Link href="/repo/vercel/next.js">vercel/next.js</Link>
                <Link href="/repo/facebook/react">facebook/react</Link>
                <Link href="/repo/oven-sh/bun">oven-sh/bun</Link>
              </div>
            </div>

            <div className="impact-hero-actions">
              <MagneticControl>
                <Button asChild>
                  <Link href="/demo">
                    <Play />
                    Try Interactive Demo
                  </Link>
                </Button>
              </MagneticControl>
              <MagneticControl>
                <Button variant="outline" asChild>
                  <Link href="/health">
                    <Stethoscope />
                    Repo Doctor
                  </Link>
                </Button>
              </MagneticControl>
            </div>

            <div className="hero-inline-chips" aria-label="Core studio capabilities">
              <span>
                <Workflow size={13} />
                Animated Flow Diagrams
              </span>
              <span>
                <Route size={13} />
                Trace Learning Path
              </span>
              <span>
                <ShieldCheck size={13} />
                AST &amp; Secret Checks
              </span>
            </div>
          </Reveal>

          <Reveal className="hero-visual" delay={0.08}>
            <ParallaxStage>
              <ArchitecturePreview />
            </ParallaxStage>
          </Reveal>
        </section>
      </CursorSpotlight>

      <footer className="landing-footer section-wrap">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          <DevLensMascot size={32} label="DevLens mascot footer badge" />
          <Brand />
        </div>
        <p>Diagram-first repo intelligence · Built on verifiable AST evidence.</p>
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
