"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Download,
  FlaskConical,
  GitCommitHorizontal,
  GitPullRequest,
  Play,
  ShieldCheck,
} from "lucide-react";
import type { ImpactSnapshot } from "@/lib/impact/types";
import { selectImpact } from "@/lib/impact/graph";
import { downloadImpact } from "@/lib/impact/reports";
import { DependencyGraph } from "./dependency-graph";
import { FileNavigation } from "./file-navigation";
import { EvidencePanel } from "./evidence-panel";
import { Button } from "../ui/button";

export function LabWorkspace({
  snapshot,
  onFocus,
  initialSelected,
}: {
  snapshot: ImpactSnapshot;
  onFocus: (path: string) => void;
  initialSelected?: string;
}) {
  const [selected, setSelected] = useState(
    () =>
      (initialSelected && snapshot.files.some((file) => file.path === initialSelected)
        ? initialSelected
        : undefined) ??
      snapshot.nodes.find((node) => node.path === "src/core/money.ts")?.path ??
      snapshot.nodes.find((node) => node.status === "parsed")?.path ??
      snapshot.files[0]?.path ??
      "",
  );
  const [root, setRoot] = useState(selected);
  const [allChanges, setAllChanges] = useState(Boolean(snapshot.pullRequest));
  const [detailWidth, setDetailWidth] = useState(320);
  const [step, setStep] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const resizing = useRef(false);
  const changedRoots = useMemo(
    () =>
      snapshot.pullRequest?.files.flatMap((file) => {
        const path = file.previousPath ?? file.path;
        return snapshot.nodes.some((node) => node.path === path) ? [path] : [];
      }) ?? [],
    [snapshot],
  );
  const selection = useMemo(
    () => selectImpact(snapshot, allChanges ? changedRoots : [root]),
    [snapshot, allChanges, changedRoots, root],
  );
  const unresolved = snapshot.nodes.flatMap((node) =>
    node.imports.filter((item) => !item.target).map((item) => ({ ...item, from: node.path })),
  );
  const guide = [
    {
      title: "Start with a small change",
      text: "money.ts is a shared utility. Its importers give us a starting point, not a risk score.",
      path: "src/core/money.ts",
    },
    {
      title: "Trace a barrel export",
      text: "totals flows through domain/index.ts into Cart. Every hop records a concrete import or re-export.",
      path: "src/domain/index.ts",
    },
    {
      title: "Find a candidate test",
      text: "checkout.spec.tsx is connected through Checkout and Cart. This makes it a review candidate, not a predicted failure.",
      path: "tests/checkout.spec.tsx",
    },
    {
      title: "Inspect a blind spot",
      text: "This computed import cannot be resolved statically. It stays visible as an unresolved boundary.",
      path: "src/telemetry.ts",
    },
  ];
  function choose(path: string) {
    setSelected(path);
  }
  function markChange(path: string) {
    setRoot(path);
    setSelected(path);
    setAllChanges(false);
  }
  return (
    <div className="lab-workspace">
      {snapshot.mode === "demo" && (
        <section className="lab-demo-banner" aria-label="Guided fixture demo">
          <div>
            <span className="lab-pill violet">
              <FlaskConical size={14} />
              LABELED FIXTURE DEMO
            </span>
            <h2>{guide[step]!.title}</h2>
            <p>{guide[step]!.text}</p>
          </div>
          <div className="lab-guide-controls">
            <span>
              Step {step + 1} of {guide.length}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const next = (step + 1) % guide.length;
                setStep(next);
                setRoot(next === 3 ? "src/telemetry.ts" : "src/core/money.ts");
                choose(guide[next]!.path);
              }}
            >
              <Play size={14} />
              {step === guide.length - 1 ? "Restart walkthrough" : "Next demo step"}
            </Button>
          </div>
        </section>
      )}
      <div className="lab-snapshot-bar">
        <span className={`lab-pill ${snapshot.coverage.partial ? "amber" : "cyan"}`}>
          <ShieldCheck size={14} />
          {snapshot.mode === "demo"
            ? "Fixture source"
            : snapshot.coverage.partial
              ? "Partial source coverage"
              : "Bounded source snapshot"}
        </span>
        <strong>{snapshot.repository}</strong>
        <span>
          <GitCommitHorizontal size={15} />
          {snapshot.commitSha.slice(0, 12)}
        </span>
        <span>{snapshot.branch}</span>
        <time dateTime={snapshot.fetchedAt}>
          {snapshot.mode === "demo"
            ? "Fixture, no live metrics"
            : new Date(snapshot.fetchedAt).toLocaleString("en", { timeZoneName: "short" })}
        </time>
      </div>
      <div className="lab-metrics">
        <div>
          <span>PARSED SOURCES</span>
          <strong>
            {snapshot.coverage.parsedFiles}
            <small> / {snapshot.coverage.eligibleFiles} eligible</small>
          </strong>
        </div>
        <div>
          <span>DIRECT DEPENDENTS</span>
          <strong>
            {selection.affected.filter((item) => item.depth === 1).length}
            <small>in parsed coverage</small>
          </strong>
        </div>
        <div>
          <span>TRANSITIVE DEPENDENTS</span>
          <strong>
            {selection.affected.filter((item) => item.depth > 1).length}
            <small>possible ripple paths</small>
          </strong>
        </div>
        <div>
          <span>CANDIDATE TESTS</span>
          <strong>
            {selection.candidateTests.length}
            <small>evidence, not predictions</small>
          </strong>
        </div>
      </div>
      {snapshot.pullRequest && (
        <details className="lab-pr-context" open>
          <summary>
            <GitPullRequest size={16} />
            PR #{snapshot.pullRequest.number}: {snapshot.pullRequest.title}
            <span>
              {snapshot.pullRequest.files.length} / {snapshot.pullRequest.changedFilesTotal} changed
              files
            </span>
          </summary>
          <p>{snapshot.pullRequest.note}</p>
          <div className="lab-pr-actions">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAllChanges(!allChanges)}
              aria-pressed={allChanges}
            >
              {allChanges ? "Inspect one file" : "Analyze all mapped PR changes"}
            </Button>
            <span>
              {changedRoots.length} changed/previous paths mapped to source nodes. Added files may
              not exist in the base snapshot.
            </span>
          </div>
          <div className="lab-pr-files">
            {snapshot.pullRequest.files.map((file) => (
              <button key={file.path} onClick={() => choose(file.previousPath ?? file.path)}>
                <span>CHANGED · {file.status}</span>
                <strong>{file.path}</strong>
                {!snapshot.nodes.some((node) => node.path === (file.previousPath ?? file.path)) && (
                  <small>Not mapped in base graph</small>
                )}
              </button>
            ))}
          </div>
          {snapshot.pullRequest.capped && (
            <p className="lab-unresolved">
              Only the first 100 changed files were retrieved. The PR scope is incomplete.
            </p>
          )}
        </details>
      )}
      {(snapshot.warnings.length > 0 || snapshot.configuration.length > 0) &&
        snapshot.mode !== "demo" && (
          <details className="warning-banner">
            <summary>
              <AlertCircle size={15} /> Coverage notes and source limitations
            </summary>
            <ul>
              {[...snapshot.warnings, ...snapshot.configuration].map((warning, index) => (
                <li key={index}>{warning}</li>
              ))}
            </ul>
          </details>
        )}
      <div className="lab-section-heading">
        <div>
          <p className="eyebrow">THE CHANGE IMPACT LAB</p>
          <h2>One change. Follow the connections.</h2>
        </div>
        <details className="export-menu">
          <summary className="export-summary">
            <Download size={15} />
            Export evidence
          </summary>
          <div className="export-options">
            <button onClick={() => downloadImpact(snapshot, selection, "md")}>
              Evidence report <span>.md</span>
            </button>
            <button onClick={() => downloadImpact(snapshot, selection, "json")}>
              Graph and evidence <span>.json</span>
            </button>
          </div>
        </details>
      </div>
      {!snapshot.nodes.length && (
        <div className="warning-banner">
          No supported JS/TS source modules were found in the listed tree. Browse the files for
          their unsupported-language or exclusion reasons; this graph cannot make dependency claims
          for them.
        </div>
      )}
      <div
        className="lab-split"
        ref={container}
        style={{ gridTemplateColumns: `minmax(0, 1fr) 12px ${detailWidth}px` }}
      >
        <div className="lab-map-column">
          <DependencyGraph
            snapshot={snapshot}
            selection={selection}
            selected={selected}
            onSelect={choose}
          />
          <section className="lab-candidate-tests">
            <div className="lab-detail-heading">
              <h2>A useful place to start testing</h2>
              <span>{selection.candidateTests.length} candidates</span>
            </div>
            {selection.candidateTests.length ? (
              selection.candidateTests.map((test) => (
                <button key={test.path} onClick={() => choose(test.path)}>
                  <span
                    className={`lab-test-basis ${test.basis === "filename-heuristic" ? "heuristic" : ""}`}
                  >
                    {test.basis === "dependency-path" ? "IMPORT PATH" : "NAME HEURISTIC"}
                  </span>
                  <strong>{test.path}</strong>
                  <small>{test.reason}</small>
                </button>
              ))
            ) : (
              <p className="lab-muted">
                No candidate tests were found in the analyzed coverage. Unparsed files and runtime
                behavior may hide additional affected tests.
              </p>
            )}
          </section>
        </div>
        <div
          className="lab-resize-handle"
          role="separator"
          aria-label="Resize evidence panel"
          aria-orientation="vertical"
          aria-valuemin={280}
          aria-valuemax={440}
          aria-valuenow={detailWidth}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              setDetailWidth((old) =>
                Math.max(280, Math.min(440, old + (event.key === "ArrowLeft" ? 20 : -20))),
              );
            }
          }}
          onPointerDown={(event) => {
            resizing.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (resizing.current && container.current)
              setDetailWidth(
                Math.max(
                  280,
                  Math.min(440, container.current.getBoundingClientRect().right - event.clientX),
                ),
              );
          }}
          onPointerUp={() => {
            resizing.current = false;
          }}
          onPointerCancel={() => {
            resizing.current = false;
          }}
        >
          <span />
        </div>
        <aside className="lab-detail-panel">
          <FileNavigation files={snapshot.files} selected={selected} onSelect={markChange} />
          <EvidencePanel
            snapshot={snapshot}
            selection={selection}
            selected={selected}
            onSelect={choose}
            onFocus={onFocus}
            onMarkChange={markChange}
          />
        </aside>
      </div>
      <details className="lab-boundaries">
        <summary>
          Unresolved import boundaries <span>{unresolved.length}</span>
        </summary>
        <p>
          External packages, computed imports and missing local targets stay explicit. These are
          boundaries, not necessarily defects.
        </p>
        <div>
          {unresolved.slice(0, 80).map((item, index) => (
            <article key={index}>
              <button onClick={() => choose(item.from)}>
                {item.from}:{item.line}
              </button>
              <code>{item.specifier}</code>
              <p>{item.reason}</p>
            </article>
          ))}
        </div>
        {unresolved.length > 80 && (
          <p>Showing the first 80 boundaries. The export includes the complete recorded list.</p>
        )}
      </details>
      <p className="lab-method-note">
        Static JS/TS file relationships only. Arrows mean “imports”, while ripple paths run from a
        changed file to its importers. Type-only edges are dashed. No code runs, no risk score is
        invented, and missing edges do not prove independence.{" "}
        <Link href="/methodology#change-impact">Read the methodology</Link>.
      </p>
    </div>
  );
}
