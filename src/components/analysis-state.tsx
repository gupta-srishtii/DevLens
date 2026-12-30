"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, LoaderCircle, RefreshCw, Search, Timer } from "lucide-react";
import type { AnalysisError } from "@/hooks/use-analysis";
import { Button } from "./ui/button";
import { RepoInput } from "./repo-input";

const LOADING_STEPS = [
  "Fetching repository metadata & tree…",
  "Reading key manifests, README & source files…",
  "Building architecture flowchart & project summary…",
];

export function AnalysisLoading({ fullName }: { fullName?: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 1800);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="analysis-loading" role="status" aria-live="polite">
      <div className="loading-heading">
        <span className="loading-lens">
          <Search size={24} />
        </span>
        <div>
          <h1>Understanding {fullName ?? "repository"}…</h1>
          <p>Inspecting real source code, manifests, and documentation from GitHub.</p>
        </div>
      </div>

      <ol className="loading-steps">
        {LOADING_STEPS.map((label, idx) => (
          <li key={label} className={idx <= step ? "active" : ""}>
            {idx < step ? (
              <CheckCircle2 size={15} />
            ) : (
              <LoaderCircle size={15} className={idx === step ? "spin" : ""} />
            )}
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <div className="skeleton-stats">
        {[1, 2, 3, 4].map((key) => (
          <div className="skeleton skeleton-stat" key={key} />
        ))}
      </div>
      <div className="skeleton-grid">
        <div className="skeleton skeleton-chart" />
        <div className="skeleton skeleton-chart" />
      </div>
      <span className="sr-only">Loading repository analysis</span>
    </div>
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
            ? "Sign in to inspect this private repo."
            : error.code === "NOT_FOUND"
              ? "We couldn’t find that repository."
              : "This view is temporarily unavailable."}
      </h1>
      <p>{error.message}</p>
      {rateLimited && (
        <p className="lab-small">
          Public unauthenticated requests allow 60 calls/hour per IP. You can add a read-only{" "}
          <code>GITHUB_TOKEN</code> in <code>.env.local</code> for 5,000 calls/hour, or try the{" "}
          <Link href="/demo" className="lab-source-link" style={{ display: "inline" }}>
            offline interactive demo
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
        {isPrivate && (
          <Button variant="outline" asChild>
            <Link href="/auth">Connect GitHub</Link>
          </Button>
        )}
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
