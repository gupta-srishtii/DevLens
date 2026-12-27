"use client";
import { useState } from "react";
import { Check, Copy, Download, ExternalLink, Terminal } from "lucide-react";
import { Button } from "../ui/button";
import { safeGithubUrl } from "@/lib/utils";

export function WorkflowBar({
  fullName,
  branch,
  htmlUrl,
}: {
  fullName: string;
  branch: string;
  htmlUrl: string;
}) {
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const httpsCmd = `git clone https://github.com/${fullName}.git`;
  const sshCmd = `git clone git@github.com:${fullName}.git`;
  const downloadHref = `/api/download?repo=${encodeURIComponent(fullName)}&branch=${encodeURIComponent(branch)}`;

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(label);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setCopiedType(null);
    }
  }

  return (
    <div className="workflow-actions" aria-label="Developer clone and download actions">
      <Button variant="outline" size="sm" asChild>
        <a href={downloadHref}>
          <Download size={14} />
          Download ZIP
        </a>
      </Button>
      <Button variant="outline" size="sm" onClick={() => copy("https", httpsCmd)}>
        {copiedType === "https" ? <Check size={14} /> : <Copy size={14} />}
        {copiedType === "https" ? "HTTPS copied" : "HTTPS clone"}
      </Button>
      <Button variant="outline" size="sm" onClick={() => copy("ssh", sshCmd)}>
        {copiedType === "ssh" ? <Check size={14} /> : <Terminal size={14} />}
        {copiedType === "ssh" ? "SSH copied" : "SSH clone"}
      </Button>
      {safeGithubUrl(htmlUrl) && (
        <Button variant="ghost" size="sm" asChild>
          <a href={safeGithubUrl(htmlUrl)} target="_blank" rel="noreferrer">
            <ExternalLink size={14} />
            GitHub
          </a>
        </Button>
      )}
      <details className="export-menu">
        <summary className="export-summary">Open in IDE</summary>
        <div className="export-options" style={{ minWidth: 280, padding: 12 }}>
          <p className="lab-small" style={{ margin: "0 0 8px" }}>
            Browsers cannot execute <code>git clone</code> directly. Copy the command and run in
            your terminal or IDE:
          </p>
          <code style={{ display: "block", fontSize: 11, marginBottom: 8 }}>{httpsCmd}</code>
          <p className="lab-small" style={{ margin: 0 }}>
            <strong>VS Code / Cursor:</strong> Command Palette → <code>Git: Clone</code> → paste{" "}
            <code>https://github.com/{fullName}.git</code>.
          </p>
        </div>
      </details>
    </div>
  );
}
