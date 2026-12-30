"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  FolderTree,
  Lightbulb,
  LoaderCircle,
  RefreshCw,
  Timer,
  Workflow,
} from "lucide-react";
import type { AnalysisError } from "@/hooks/use-analysis";
import { Button } from "./ui/button";
import { RepoInput } from "./repo-input";

const STORYBOARD_STAGES = [
  {
    id: "tree",
    title: "Fetching Tree",
    caption: "Scanning repository metadata, default branch & file directory.",
    icon: FolderTree,
  },
  {
    id: "entrypoints",
    title: "Reading Entrypoints",
    caption: "Opening README, manifests, route files & core startup modules.",
    icon: FileCode2,
  },
  {
    id: "flow",
    title: "Mapping Flow",
    caption: "Building interactive execution flowchart & AST import graph.",
    icon: Workflow,
  },
  {
    id: "advice",
    title: "Synthesizing Advice",
    caption: "Preparing story explainer, upgrade ideas & Repo Doctor checks.",
    icon: Lightbulb,
  },
] as const;

export function AnalysisLoading({ fullName }: { fullName?: string }) {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((prev) => (prev < STORYBOARD_STAGES.length - 1 ? prev + 1 : prev));
    }, 1450);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section
      className="storyboard-loader"
      role="status"
      aria-live="polite"
      aria-label="Repository Storyboard Loader"
    >
      <div className="loading-heading" style={{ marginBottom: 0 }}>
        <span
          className="loading-lens"
          style={{
            background: "var(--dev-blue-wash)",
            color: "var(--dev-blue)",
            border: "var(--dev-card-border)",
          }}
        >
          <LoaderCircle size={24} className={reduced ? "" : "spin"} />
        </span>
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>
            REPO STORYBOARD LOADER · STEP {step + 1} OF {STORYBOARD_STAGES.length}
          </p>
          <h1>Building visual studio for {fullName ?? "repository"}…</h1>
          <p>
            Reading real source files, manifests, and routes from GitHub — never synthetic filler.
          </p>
        </div>
      </div>

      <div className="storyboard-track" aria-hidden="true">
        <svg viewBox="0 0 680 46" style={{ width: "100%", height: 42, display: "block" }}>
          <line
            x1="44"
            y1="23"
            x2="636"
            y2="23"
            stroke="var(--dev-border)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <motion.line
            x1="44"
            y1="23"
            x2={44 + (step / (STORYBOARD_STAGES.length - 1)) * 592}
            y2="23"
            stroke="var(--dev-blue)"
            strokeWidth="4.5"
            strokeLinecap="round"
            initial={false}
            animate={{ x2: 44 + (step / (STORYBOARD_STAGES.length - 1)) * 592 }}
            transition={{ duration: reduced ? 0 : 0.4 }}
          />
          {[0, 1, 2, 3].map((idx) => {
            const cx = 44 + (idx / 3) * 592;
            const active = idx === step;
            const done = idx < step;
            return (
              <g key={idx}>
                <circle
                  cx={cx}
                  cy="23"
                  r={active ? 13 : 10}
                  fill={
                    done ? "var(--dev-green)" : active ? "var(--dev-blue)" : "var(--dev-surface)"
                  }
                  stroke="var(--dev-ink)"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y="27"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={done || active ? "#ffffff" : "var(--dev-text)"}
                >
                  {done ? "✓" : idx + 1}
                </text>
              </g>
            );
          })}
          {!reduced && (
            <motion.circle
              cy="23"
              r="5"
              fill="var(--dev-coral)"
              animate={{ cx: [44, 241, 439, 636] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </svg>
      </div>

      <div className="storyboard-stages">
        {STORYBOARD_STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isComplete = idx < step;
          const isCurrent = idx === step;
          return (
            <article
              key={stage.id}
              className={`storyboard-card ${isComplete ? "complete" : isCurrent ? "active" : ""}`}
            >
              <div className="storyboard-card-head">
                <span>STAGE {idx + 1}</span>
                {isComplete ? <CheckCircle2 size={15} /> : <Icon size={15} />}
              </div>
              <strong>{stage.title}</strong>
              <small>{stage.caption}</small>
            </article>
          );
        })}
      </div>
      <span className="sr-only">Loading repository analysis</span>
    </section>
  );
}

export function AnalysisFailure({
  error,
  retry,
  showInput = true,
}: {
  error: AnalysisError;
  retry: () => void;
  showInput?: boolean;
}) {
  const rateLimited = error.code.includes("RATE_LIMIT");
  const isPrivate = error.code === "PRIVATE_REPOSITORY";
  return (
    <section className="analysis-failure" role="alert">
      <div className="failure-icon">
        {rateLimited ? <Timer size={28} /> : <AlertCircle size={28} />}
      </div>
      <p className="eyebrow">
        {rateLimited
          ? "GITHUB RATE LIMIT REACHED"
          : isPrivate
            ? "PRIVATE REPOSITORY"
            : "ANALYSIS UNAVAILABLE"}
      </p>
      <h1>
        {rateLimited
          ? "GitHub needs a breather."
          : isPrivate
            ? "This repository is private."
            : error.code === "NOT_FOUND"
              ? "We couldn’t find that repository."
              : "This view is temporarily unavailable."}
      </h1>
      <p>{error.message}</p>
      {rateLimited && (
        <p className="lab-small">
          Public unauthenticated requests allow 60 calls/hour per IP. You can configure a read-only{" "}
          <code>GITHUB_TOKEN</code> on the server for 5,000 calls/hour, or explore the{" "}
          <Link href="/demo" className="lab-source-link" style={{ display: "inline" }}>
            interactive offline demo
          </Link>
          .
        </p>
      )}
      {error.retryAt && (
        <p className="retry-time">
          Try again after {new Date(error.retryAt).toLocaleString("en", { timeZoneName: "short" })}.
        </p>
      )}
      <div className="failure-actions">
        <Button onClick={retry}>
          <RefreshCw />
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/demo">Open Demo</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/">Back to explore</Link>
        </Button>
      </div>
      {showInput && (
        <div className="failure-search">
          <p>Or analyze a different public repository:</p>
          <RepoInput compact />
        </div>
      )}
    </section>
  );
}
