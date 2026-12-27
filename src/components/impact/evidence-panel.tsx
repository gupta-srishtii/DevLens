import { Check, ExternalLink, FlaskConical, GitBranch } from "lucide-react";
import type { ImpactSelection, ImpactSnapshot } from "@/lib/impact/types";
import { Button } from "../ui/button";

export function EvidencePanel({
  snapshot,
  selection,
  selected,
  onSelect,
  onFocus,
  onMarkChange,
}: {
  snapshot: ImpactSnapshot;
  selection: ImpactSelection;
  selected: string;
  onSelect: (path: string) => void;
  onFocus: (path: string) => void;
  onMarkChange: (path: string) => void;
}) {
  const node = snapshot.nodes.find((item) => item.path === selected);
  const file = snapshot.files.find((item) => item.path === selected);
  const pathEvidence = selection.affected.find((item) => item.path === selected);
  const incoming = snapshot.edges.filter((edge) => edge.to === selected);
  const sourceUrl =
    snapshot.mode === "live"
      ? `https://github.com/${snapshot.repository}/blob/${snapshot.commitSha}/${selected.split("/").map(encodeURIComponent).join("/")}`
      : undefined;
  return (
    <section className="lab-evidence" aria-label="Selected file evidence">
      <div className="lab-detail-heading">
        <h2>Follow the evidence</h2>
        <GitBranch size={16} />
      </div>
      <code className="lab-selected-path">{selected || "Select a source file"}</code>
      {node && !selection.roots.includes(selected) && (
        <Button variant="outline" size="sm" onClick={() => onMarkChange(selected)}>
          Mark this file as the change
        </Button>
      )}
      {file && (
        <>
          <p className={`lab-file-status ${file.status}`}>
            <span>
              {file.status === "parsed" ? <Check size={14} /> : <FlaskConical size={14} />}
              {file.status}
            </span>
            {file.reason}
          </p>
          {sourceUrl && (
            <a className="lab-source-link" href={sourceUrl} target="_blank" rel="noreferrer">
              View pinned source <ExternalLink size={13} />
            </a>
          )}
          {file.status === "excluded" && snapshot.mode === "live" && (
            <Button variant="outline" size="sm" onClick={() => onFocus(file.path)}>
              Rebuild with this file prioritized
            </Button>
          )}
        </>
      )}
      {pathEvidence && (
        <div className="lab-path-evidence">
          <h3>Why it may be affected</h3>
          <ol>
            {pathEvidence.chain.map((path, index) => (
              <li key={path}>
                <span>{index === 0 ? "CHANGE" : "IMPORTER"}</span>
                <button onClick={() => onSelect(path)}>{path}</button>
              </li>
            ))}
          </ol>
          <p>
            Each importer has an AST-recorded import or re-export of the previous file. Symbol usage
            and runtime execution are not evaluated.
          </p>
        </div>
      )}
      {node && (
        <>
          <details className="lab-evidence-section" open>
            <summary>
              Imports from this file <span>{node.imports.length}</span>
            </summary>
            {node.imports.length ? (
              node.imports.map((item, index) => (
                <div className="lab-import" key={`${item.line}-${index}`}>
                  <div>
                    <code>L{item.line}</code>
                    <span>
                      {item.kind}
                      {item.typeOnly ? " · type only" : ""}
                    </span>
                  </div>
                  <strong>{item.specifier}</strong>
                  {item.target ? (
                    <button onClick={() => onSelect(item.target!)}>{item.target}</button>
                  ) : (
                    <p className="lab-unresolved">Unresolved · {item.reason}</p>
                  )}
                  {item.target &&
                    snapshot.nodes.find((entry) => entry.path === item.target)?.status !==
                      "parsed" && (
                      <p className="lab-unresolved">
                        Target is in the tree but was not parsed. Its own dependencies are unknown.
                      </p>
                    )}
                </div>
              ))
            ) : (
              <p className="lab-muted">
                {node.status === "parsed"
                  ? "No supported import references were recorded."
                  : "This source was not parsed; absence of edges is not evidence of independence."}
              </p>
            )}
          </details>
          <details className="lab-evidence-section">
            <summary>
              Direct importers <span>{incoming.length}</span>
            </summary>
            {incoming.map((edge, index) => (
              <div className="lab-import" key={`${edge.from}-${index}`}>
                <button onClick={() => onSelect(edge.from)}>{edge.from}</button>
                <p>
                  L{edge.line} · {edge.kind} <code>{edge.specifier}</code>
                </p>
              </div>
            ))}
            {!incoming.length && (
              <p className="lab-muted">No direct importer found in the parsed coverage.</p>
            )}
          </details>
          {node.diagnostics.length > 0 && (
            <div className="warning-banner">
              <strong>Parser limitations</strong>
              <ul>
                {node.diagnostics.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {!node && (
        <p className="lab-muted">
          {!file && snapshot.pullRequest
            ? "This changed path is absent from the bounded PR base inventory. New files, renamed paths and omitted tree entries cannot be analyzed as if they were present. No dependency claim is made for this path."
            : "Unsupported language or non-source file. JavaScript and TypeScript module relationships are the supported scope; no dependency claims are made for this file."}
        </p>
      )}
    </section>
  );
}
