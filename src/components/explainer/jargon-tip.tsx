"use client";
import { useState } from "react";
import { HelpCircle } from "lucide-react";
import type { Analysis } from "@/lib/types";
import type { IntelligenceSnapshot } from "@/lib/intelligence/types";

export type JargonEntry = {
  term: string;
  short: string;
  whyHere: string;
};

const JARGON_DICTIONARY: Record<string, { short: string }> = {
  AST: {
    short:
      "Abstract Syntax Tree: parses source code into a structured syntax tree so tools inspect functions and imports safely without executing code.",
  },
  "App Router": {
    short:
      "Next.js directory routing where page.tsx renders screens and route.ts defines server HTTP API handlers.",
  },
  Entrypoint: {
    short:
      "The first file executed when a program or page loads (such as index.ts, main.py, or src/app/page.tsx).",
  },
  ORM: {
    short:
      "Object-Relational Mapping library (like Prisma or SQLAlchemy) that reads and writes database tables using typed language code.",
  },
  Lockfile: {
    short:
      "Exact snapshot of installed library versions (package-lock.json, pnpm-lock.yaml) so builds stay identical everywhere.",
  },
  "REST API": {
    short:
      "HTTP endpoints (GET, POST, PUT, DELETE) that let the browser or external apps exchange structured JSON with the server.",
  },
  Schema: {
    short:
      "Strict data shape blueprint (via Zod or TypeScript) that rejects malformed inputs before they crash core logic.",
  },
  "Reverse Import": {
    short:
      "Shows which other modules depend on a file — helpful for estimating what breaks when editing shared utilities.",
  },
  Middleware: {
    short:
      "Code that inspects incoming requests before they reach a route (commonly used for auth, caching, or rate limits).",
  },
};

export function JargonTerm({
  term,
  whyHere,
}: {
  term: keyof typeof JARGON_DICTIONARY | string;
  whyHere?: string;
}) {
  const [open, setOpen] = useState(false);
  const info = JARGON_DICTIONARY[term] ?? {
    short: "Technical term extracted from the inspected repository structure.",
  };

  return (
    <span className="jargon-wrap">
      <button
        type="button"
        className="jargon-chip"
        aria-expanded={open}
        title={`${term}: ${info.short}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <HelpCircle size={12} />
        <span>{term}</span>
      </button>
      {open && (
        <span className="jargon-popover" role="note">
          <strong>{term}:</strong> {info.short}
          {whyHere ? (
            <>
              <br />
              <small>In this repo: {whyHere}</small>
            </>
          ) : null}
        </span>
      )}
    </span>
  );
}

/** Builds jargon chips tailored strictly to concepts actually present in the inspected repository. */
export function JargonGlossaryStrip({
  analysis,
  intelligence,
}: {
  analysis?: Analysis | null;
  intelligence?: IntelligenceSnapshot | null;
}) {
  const items: JargonEntry[] = [];

  if (intelligence?.entryPoints.length) {
    items.push({
      term: "Entrypoint",
      short: JARGON_DICTIONARY.Entrypoint!.short,
      whyHere: `${intelligence.entryPoints[0]} anchors startup execution.`,
    });
  }
  if (intelligence?.frameworks.some((f) => f.name === "Next.js")) {
    items.push({
      term: "App Router",
      short: JARGON_DICTIONARY["App Router"]!.short,
      whyHere: "Next.js framework signals detected in repository.",
    });
  }
  if (intelligence?.apiRoutes.length) {
    items.push({
      term: "REST API",
      short: JARGON_DICTIONARY["REST API"]!.short,
      whyHere: `${intelligence.apiRoutes.length} HTTP route handler(s) extracted.`,
    });
  }
  if (intelligence?.architecture.databaseSignals.length) {
    items.push({
      term: "ORM",
      short: JARGON_DICTIONARY.ORM!.short,
      whyHere: intelligence.architecture.databaseSignals[0]!,
    });
  }
  if (intelligence?.frameworks.some((f) => f.name === "Zod")) {
    items.push({
      term: "Schema",
      short: JARGON_DICTIONARY.Schema!.short,
      whyHere: "Zod validation dependency detected in manifests.",
    });
  }
  if (intelligence?.lockfiles.length || analysis?.technologies.length) {
    items.push({
      term: "Lockfile",
      short: JARGON_DICTIONARY.Lockfile!.short,
      whyHere: intelligence?.lockfiles[0]
        ? `${intelligence.lockfiles[0]} locks dependency versions.`
        : "Manifest files track package dependencies.",
    });
  }
  items.push({
    term: "AST",
    short: JARGON_DICTIONARY.AST!.short,
    whyHere: intelligence
      ? `${intelligence.coverage.analyzedFiles} source file(s) parsed without running repo scripts.`
      : "Inspects source files safely without executing repo code.",
  });

  return (
    <div className="jargon-strip" aria-label="Plain-language technical glossary">
      <span className="jargon-strip-label">Tap unfamiliar terms:</span>
      <div className="jargon-strip-items">
        {items.slice(0, 6).map((entry) => (
          <JargonTerm key={entry.term} term={entry.term} whyHere={entry.whyHere} />
        ))}
      </div>
    </div>
  );
}
