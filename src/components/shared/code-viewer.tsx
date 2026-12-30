"use client";
import { useMemo, useState } from "react";
import hljs from "highlight.js";
import { Check, Copy } from "lucide-react";
import { Button } from "../ui/button";

function inferHljsLanguage(path: string): string | undefined {
  const ext = path.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    mts: "typescript",
    cts: "typescript",
    js: "javascript",
    jsx: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    py: "python",
    json: "json",
    yml: "yaml",
    yaml: "yaml",
    css: "css",
    scss: "scss",
    md: "markdown",
    sh: "bash",
    sql: "sql",
    rs: "rust",
    go: "go",
  };
  return ext ? map[ext] : undefined;
}

export function CodeViewer({ path, text }: { path: string; text: string }) {
  const [copied, setCopied] = useState(false);

  const highlighted = useMemo(() => {
    const lang = inferHljsLanguage(path);
    try {
      if (lang && hljs.getLanguage(lang)) {
        return hljs.highlight(text, { language: lang }).value;
      }
      return hljs.highlightAuto(text.slice(0, 8000)).value;
    } catch {
      return null;
    }
  }, [path, text]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const lines = text ? text.split(/\r?\n/).length : 0;

  return (
    <div className="code-viewer">
      <div className="code-viewer-bar">
        <span>
          {path} · {lines} line{lines === 1 ? "" : "s"}
        </span>
        <Button variant="ghost" size="sm" onClick={copyCode}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <div className="code-viewer-scroll">
        {highlighted ? (
          <pre>
            <code className="hljs" dangerouslySetInnerHTML={{ __html: highlighted }} />
          </pre>
        ) : (
          <pre>
            <code>{text || "(Empty file)"}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
