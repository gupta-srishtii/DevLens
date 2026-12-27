# Diagram Engine

Implemented in `src/lib/intelligence/architecture.ts`, `src/lib/intelligence/diagrams.ts`, `src/components/diagrams/react-flow-graph.tsx`, and `src/components/diagrams/mermaid-viewer.tsx`.

## React Flow Interactive Graphs

- **Architecture Mode:** Displays inferred architectural layers (`frontend`, `api`, `backend`, `database`, `auth`, `shared`, `tests`, `config`) and verified cross-layer import edges. Clicking a layer expands its inspected files so developers can jump straight to file explanations and source code.
- **Dependency Mode:** Shows AST-resolved file-to-file imports (dashed edges for `typeOnly` imports), neighborhood focus around the selected file, search filtering, zoom/pan controls, minimap, accessible HTML node table, and JSON export.

## Mermaid Flowcharts & Sequence Diagrams

Generated deterministically from inspected code:

1. **System Architecture Map (`flowchart LR`)** — layer nodes with file counts and cross-layer edges.
2. **API Route & Handler Flow (`flowchart TD`)** — detected HTTP routes -> handler file -> downstream local imports.
3. **Entry Point & Module Execution Flow (`flowchart TD`)** — 2-hop static reachability from detected entry points.
4. **Representative Request Sequence (`sequenceDiagram`)** — interaction sequence derived from the primary detected API route or entry file.

Mermaid renders with `securityLevel: "strict"` and exports to `.svg` and `.mmd`. Every diagram displays a confidence level and explicit scope limitations.
