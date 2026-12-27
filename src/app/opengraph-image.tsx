import { ImageResponse } from "next/og";

export const alt = "DevLens — Understand any codebase. Maintain every repository.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        background: "#0b0e14",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        color: "#e6edf3",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", fontSize: 28, color: "#56d4dd", marginBottom: 45 }}>
        DevLens · CODEBASE INTELLIGENCE & GUARDIAN
      </div>
      <div
        style={{
          fontSize: 82,
          letterSpacing: -4,
          lineHeight: 1.08,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <span>Understand any codebase.</span>
        <span>Maintain every repository.</span>
      </div>
      <div style={{ color: "#8b949e", fontSize: 25, marginTop: 40 }}>
        Architecture diagrams · Smart file explanations · Repo Revival · Push Guardian
      </div>
    </div>,
    size,
  );
}
