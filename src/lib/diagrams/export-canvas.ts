import type { Edge, Node } from "@xyflow/react";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export type CanvasExportItem = {
  id: string;
  x: number;
  y: number;
  title: string;
  subtitle: string;
  tag: string;
  color: string;
  isNote?: boolean;
};

/** Builds a clean self-contained SVG poster string from current React Flow canvas nodes & edges. */
export function buildCanvasSvg(
  items: CanvasExportItem[],
  edges: Edge[],
  repository: string,
  darkTheme: boolean,
): string {
  const padding = 48;
  const nodeW = 215;
  const nodeH = 92;

  const minX = items.length ? Math.min(...items.map((n) => n.x)) : 0;
  const minY = items.length ? Math.min(...items.map((n) => n.y)) : 0;
  const maxX = items.length ? Math.max(...items.map((n) => n.x + nodeW)) : 700;
  const maxY = items.length ? Math.max(...items.map((n) => n.y + nodeH)) : 420;

  const width = Math.max(760, Math.round(maxX - minX + padding * 2));
  const height = Math.max(440, Math.round(maxY - minY + padding * 2 + 34));
  const ox = padding - minX;
  const oy = padding + 34 - minY;

  const bg = darkTheme ? "#0E1117" : "#FBF9F5";
  const surface = darkTheme ? "#161B22" : "#FFFFFF";
  const ink = darkTheme ? "#F0F6FC" : "#14161A";
  const muted = darkTheme ? "#9BA6B8" : "#4B5563";

  const posMap = new Map(items.map((n) => [n.id, n]));

  const edgeSvg = edges
    .map((e) => {
      const from = posMap.get(e.source);
      const to = posMap.get(e.target);
      if (!from || !to) return "";
      const x1 = from.x + ox + nodeW / 2;
      const y1 = from.y + oy + nodeH / 2;
      const x2 = to.x + ox + nodeW / 2;
      const y2 = to.y + oy + nodeH / 2;
      const stroke = typeof e.style?.stroke === "string" ? e.style.stroke : "#2563EB";
      const label = typeof e.label === "string" ? e.label : "";
      return [
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${escapeXml(stroke)}" stroke-width="2.2" marker-end="url(#arrow)" />`,
        label
          ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 6}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="${muted}">${escapeXml(label)}</text>`
          : "",
      ].join("");
    })
    .join("\n");

  const nodeSvg = items
    .map((n) => {
      const x = n.x + ox;
      const y = n.y + oy;
      const fill = n.isNote ? "#FEF3C7" : surface;
      const titleColor = n.isNote ? "#14161A" : ink;
      const subColor = n.isNote ? "#4B5563" : muted;
      return `
        <g transform="translate(${x}, ${y})">
          <rect width="${nodeW}" height="${nodeH}" rx="10" fill="${fill}" stroke="${ink}" stroke-width="1.8" />
          <rect width="${nodeW}" height="6" rx="3" fill="${escapeXml(n.color)}" />
          <text x="12" y="24" font-family="monospace" font-size="10" font-weight="700" fill="${escapeXml(n.color)}">${escapeXml(n.tag.slice(0, 26))}</text>
          <text x="12" y="45" font-family="sans-serif" font-size="13" font-weight="700" fill="${titleColor}">${escapeXml(n.title.slice(0, 26))}</text>
          <text x="12" y="66" font-family="sans-serif" font-size="11" fill="${subColor}">${escapeXml(n.subtitle.slice(0, 32))}</text>
        </g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${ink}" />
    </marker>
  </defs>
  <rect width="100%" height="100%" fill="${bg}" />
  <text x="${padding}" y="30" font-family="sans-serif" font-size="14" font-weight="700" fill="${ink}">DevLens Flow Studio · ${escapeXml(repository)}</text>
  ${edgeSvg}
  ${nodeSvg}
</svg>`;
}

/** Downloads the SVG string as a 2x crisp PNG image via offscreen HTML5 Canvas, falling back to SVG if blocked. */
export async function exportCanvasAsPng(svgString: string, filename: string): Promise<boolean> {
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
    });
    if (!loaded || !img.width || !img.height) return false;

    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/png"),
    );
    if (!pngBlob) return false;

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(pngUrl);
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function nodesToExportItems(nodes: Node[]): CanvasExportItem[] {
  return nodes.map((n) => {
    const data = n.data as Record<string, unknown>;
    if (n.type === "stickyNote") {
      return {
        id: n.id,
        x: n.position.x,
        y: n.position.y,
        title: "Sticky Note",
        subtitle: String(data.text ?? "Note"),
        tag: "STICKY NOTE",
        color: "#D97706",
        isNote: true,
      };
    }
    const rawColor = String(data.exportColor ?? data.color ?? "#2563EB");
    const safeColor = rawColor.startsWith("var(") ? "#2563EB" : rawColor;
    return {
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      title: String(data.title ?? n.id),
      subtitle: String(data.subtitle ?? ""),
      tag: String(data.tag ?? "MODULE"),
      color: safeColor,
    };
  });
}
