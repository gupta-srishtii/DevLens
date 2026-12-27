"use client";
import { useMemo, useState } from "react";
import { ChevronRight, FileCode2, Folder, Search } from "lucide-react";
import type { ImpactFile } from "@/lib/impact/types";

type FolderNode = { folders: Map<string, FolderNode>; files: ImpactFile[] };
function FileFolder({
  folder,
  name,
  selected,
  onSelect,
  depth = 0,
}: {
  folder: FolderNode;
  name: string;
  selected: string;
  onSelect: (path: string) => void;
  depth?: number;
}) {
  const content = (
    <>
      {[...folder.folders]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => (
          <FileFolder
            key={key}
            folder={child}
            name={key}
            selected={selected}
            onSelect={onSelect}
            depth={depth + 1}
          />
        ))}
      {folder.files.map((file) => (
        <button
          key={file.path}
          className={`lab-file ${file.path === selected ? "active" : ""}`}
          onClick={() => onSelect(file.path)}
          aria-label={`Select file ${file.path}`}
          aria-pressed={file.path === selected}
          title={`${file.path} — ${file.reason}`}
        >
          <FileCode2 size={14} />
          <span>{file.path.split("/").pop()}</span>
          <i className={file.status} aria-label={file.status} />
        </button>
      ))}
    </>
  );
  return depth === 0 ? (
    <div>{content}</div>
  ) : (
    <details open={depth <= 2}>
      <summary>
        <ChevronRight size={13} />
        <Folder size={14} />
        {name}
      </summary>
      <div className="lab-folder-contents">{content}</div>
    </details>
  );
}
export function FileNavigation({
  files,
  selected,
  onSelect,
}: {
  files: ImpactFile[];
  selected: string;
  onSelect: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const { tree, matches } = useMemo(() => {
    const matches = files.filter(
      (file) =>
        file.path.toLowerCase().includes(query.toLowerCase()) &&
        (filter === "all" || (filter === "parsed" ? file.status === "parsed" : file.isTest)),
    );
    const tree: FolderNode = { folders: new Map(), files: [] };
    for (const file of matches.slice(0, 200)) {
      const parts = file.path.split("/");
      let folder = tree;
      for (const part of parts.slice(0, -1)) {
        if (!folder.folders.has(part)) folder.folders.set(part, { folders: new Map(), files: [] });
        folder = folder.folders.get(part)!;
      }
      folder.files.push(file);
    }
    return { tree, matches: matches.length };
  }, [files, query, filter]);
  return (
    <section className="lab-file-browser" aria-label="Snapshot file structure">
      <div className="lab-detail-heading">
        <h2>Repository files</h2>
        <span>{files.length} listed</span>
      </div>
      <label className="lab-file-search">
        <Search size={15} />
        <span className="sr-only">Search repository files</span>
        <input
          placeholder="Search path or filename…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="lab-segment" role="group" aria-label="File filter">
        {["all", "parsed", "tests"].map((value) => (
          <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {value === "all" ? "All files" : value === "parsed" ? "Parsed" : "Tests"}
          </button>
        ))}
      </div>
      <div className="lab-file-tree">
        {matches ? (
          <FileFolder folder={tree} name="root" selected={selected} onSelect={onSelect} />
        ) : (
          <p className="lab-muted">No matching files in the listed snapshot.</p>
        )}
      </div>
      {matches > 200 && (
        <p className="lab-small">
          Showing 200 of {matches} matches. Narrow the search to find more.
        </p>
      )}
    </section>
  );
}
