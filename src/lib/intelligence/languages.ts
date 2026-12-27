import ts from "typescript";
import type { ImportReference } from "../impact/types";
import { IMPACT_LIMITS } from "../impact/types";
import type { DetectedRoute, ExtractedSymbol, ManifestInfo } from "./types";

const EXTENSION_LANGUAGE: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TypeScript (React)",
  mts: "TypeScript",
  cts: "TypeScript",
  js: "JavaScript",
  jsx: "JavaScript (React)",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  go: "Go",
  rs: "Rust",
  java: "Java",
  rb: "Ruby",
  php: "PHP",
  css: "CSS",
  scss: "SCSS",
  html: "HTML",
  json: "JSON",
  yml: "YAML",
  yaml: "YAML",
  toml: "TOML",
  md: "Markdown",
  sql: "SQL",
  prisma: "Prisma",
  sh: "Shell",
};

/** Detects human-readable language name from a repository file path. */
export function detectLanguage(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith("dockerfile")) return "Dockerfile";
  const ext = lower.includes(".") ? (lower.split(".").pop() ?? "") : "";
  return EXTENSION_LANGUAGE[ext] ?? "Other";
}

export function isSupportedAstPath(path: string): boolean {
  return /\.(?:[cm]?[jt]s|[jt]sx|py)$/i.test(path) && !/\.d\.[cm]?ts$/i.test(path);
}

export function isManifestPath(path: string): boolean {
  const name = path.split("/").pop()?.toLowerCase() ?? "";
  return (
    name === "package.json" ||
    name === "requirements.txt" ||
    name === "pyproject.toml" ||
    name === "cargo.toml" ||
    name === "go.mod"
  );
}

export function isLockfilePath(path: string): boolean {
  const name = path.split("/").pop()?.toLowerCase() ?? "";
  return [
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lockb",
    "bun.lock",
    "poetry.lock",
    "cargo.lock",
    "go.sum",
  ].includes(name);
}

export function isConfigPath(path: string): boolean {
  const name = path.split("/").pop()?.toLowerCase() ?? "";
  return (
    /^(?:tsconfig|jsconfig|next\.config|vite\.config|vitest\.config|playwright\.config|eslint\.config|tailwind\.config|postcss\.config|drizzle\.config|prisma\.config)\./i.test(
      name,
    ) ||
    /^\.env\.example$|^vercel\.json$|^\.prettierrc|^components\.json$|^dockerfile$/i.test(name) ||
    path.startsWith(".github/workflows/")
  );
}

export type ParsedSourceInfo = {
  references: ImportReference[];
  symbols: ExtractedSymbol[];
  routes: DetectedRoute[];
  diagnostics: string[];
  linesOfCode: number;
};

/** Parses TS/JS AST purely in memory without evaluating repository code. */
export function parseTypeScriptSource(path: string, text: string): ParsedSourceInfo {
  const references: ImportReference[] = [];
  const symbols: ExtractedSymbol[] = [];
  const routes: DetectedRoute[] = [];
  const warnings: string[] = [];
  const linesOfCode = text.split(/\r?\n/).length;

  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const host: ts.CompilerHost = {
    getSourceFile: (name) => (name === path ? source : undefined),
    getDefaultLibFileName: () => "lib.d.ts",
    writeFile: () => {},
    getCurrentDirectory: () => "",
    getDirectories: () => [],
    fileExists: (name) => name === path,
    readFile: (name) => (name === path ? text : undefined),
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
  };
  const program = ts.createProgram(
    [path],
    { noLib: true, noResolve: true, allowJs: true, jsx: ts.JsxEmit.Preserve },
    host,
  );
  const diagnostics = program
    .getSyntacticDiagnostics(source)
    .slice(0, 6)
    .map((item) => ts.flattenDiagnosticMessageText(item.messageText, " "));

  const lineOf = (pos: number) => source.getLineAndCharacterOfPosition(pos).line + 1;
  const hasExport = (node: ts.Node) =>
    Boolean(
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
    );

  const isNextAppRoute = /(?:^|\/)app\/api\/.*\/route\.[jt]sx?$/i.test(path);
  const httpMethods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

  function addRef(
    node: ts.Node,
    literal: ts.Node | undefined,
    kind: ImportReference["kind"],
    typeOnly = false,
  ) {
    if (references.length >= IMPACT_LIMITS.maxImportsPerFile) {
      warnings.push(`Import limit (${IMPACT_LIMITS.maxImportsPerFile}) reached.`);
      return;
    }
    references.push({
      specifier: literal && ts.isStringLiteralLike(literal) ? literal.text : "<nonliteral>",
      line: lineOf(node.getStart(source)),
      kind,
      typeOnly,
    });
  }

  // Extract top-level symbols accurately
  for (const stmt of source.statements) {
    const startLine = lineOf(stmt.getStart(source));
    const endLine = lineOf(stmt.getEnd());
    const exported = hasExport(stmt);

    if (ts.isFunctionDeclaration(stmt) && stmt.name) {
      const name = stmt.name.text;
      const isHook = /^use[A-Z]/.test(name);
      const isComponent = /^[A-Z]/.test(name) && /\.[jt]sx$/.test(path);
      const isRoute = isNextAppRoute && exported && httpMethods.has(name);
      symbols.push({
        name,
        kind: isRoute ? "route" : isHook ? "hook" : isComponent ? "component" : "function",
        exported,
        line: startLine,
        endLine,
      });
      if (isRoute) {
        const apiPath =
          "/" +
          path
            .replace(/^src\//, "")
            .replace(/^app\//, "")
            .replace(/\/route\.[jt]sx?$/i, "");
        routes.push({
          method: name,
          path: apiPath,
          file: path,
          line: startLine,
          framework: "Next.js App Router",
        });
      }
    } else if (ts.isClassDeclaration(stmt) && stmt.name) {
      symbols.push({
        name: stmt.name.text,
        kind: "class",
        exported,
        line: startLine,
        endLine,
      });
    } else if ((ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) && stmt.name) {
      symbols.push({
        name: stmt.name.text,
        kind: "type",
        exported,
        line: startLine,
        endLine,
      });
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name)) continue;
        const name = decl.name.text;
        const init = decl.initializer;
        const isFn = init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init));
        const isHook = isFn && /^use[A-Z]/.test(name);
        const isComponent = isFn && /^[A-Z]/.test(name) && /\.[jt]sx$/.test(path);
        const isRoute = isNextAppRoute && exported && httpMethods.has(name);
        symbols.push({
          name,
          kind: isRoute
            ? "route"
            : isHook
              ? "hook"
              : isComponent
                ? "component"
                : isFn
                  ? "function"
                  : "const",
          exported,
          line: lineOf(decl.getStart(source)),
          endLine: lineOf(decl.getEnd()),
        });
        if (isRoute) {
          const apiPath =
            "/" +
            path
              .replace(/^src\//, "")
              .replace(/^app\//, "")
              .replace(/\/route\.[jt]sx?$/i, "");
          routes.push({
            method: name,
            path: apiPath,
            file: path,
            line: lineOf(decl.getStart(source)),
            framework: "Next.js App Router",
          });
        }
      }
    }
  }

  // Traverse AST for imports and Express/Fastify-like route calls
  const stack: ts.Node[] = [source];
  let visited = 0;
  while (stack.length && visited++ < 30_000) {
    const node = stack.pop()!;
    if (ts.isImportDeclaration(node)) {
      addRef(node, node.moduleSpecifier, "import", Boolean(node.importClause?.isTypeOnly));
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      addRef(node, node.moduleSpecifier, "re-export", node.isTypeOnly);
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      addRef(node, node.moduleReference.expression, "require", node.isTypeOnly);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      addRef(node, node.argument.literal, "import-type", true);
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        addRef(node, node.arguments[0], "dynamic-import");
      } else if (ts.isIdentifier(node.expression) && node.expression.text === "require") {
        addRef(node, node.arguments[0], "require");
      } else if (
        ts.isPropertyAccessExpression(node.expression) &&
        ["get", "post", "put", "patch", "delete"].includes(
          node.expression.name.text.toLowerCase(),
        ) &&
        node.arguments[0] &&
        ts.isStringLiteralLike(node.arguments[0]) &&
        node.arguments[0].text.startsWith("/")
      ) {
        const caller = node.expression.expression.getText(source);
        if (/^(?:app|router|server|fastify)$/i.test(caller)) {
          routes.push({
            method: node.expression.name.text.toUpperCase(),
            path: node.arguments[0].text,
            file: path,
            line: lineOf(node.getStart(source)),
            framework: "Node HTTP Router",
          });
        }
      }
    }
    ts.forEachChild(node, (child) => {
      stack.push(child);
    });
  }
  if (stack.length) warnings.push("AST traversal limit reached.");
  routes.sort((a, b) => a.line - b.line);

  return {
    references,
    symbols: symbols.slice(0, 80),
    routes,
    diagnostics: [...diagnostics, ...new Set(warnings)],
    linesOfCode,
  };
}

/** Static line-level parser for Python modules (.py). Never executes Python code. */
export function parsePythonSource(path: string, text: string): ParsedSourceInfo {
  const references: ImportReference[] = [];
  const symbols: ExtractedSymbol[] = [];
  const routes: DetectedRoute[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, idx) => {
    const lineNum = idx + 1;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const fromMatch = /^from\s+([.\w]+)\s+import\s+/.exec(trimmed);
    if (fromMatch?.[1]) {
      const mod = fromMatch[1];
      const specifier = mod.startsWith(".")
        ? mod.replace(/^\.\./, "../").replace(/^\./, "./").replace(/\./g, "/")
        : mod;
      references.push({ specifier, line: lineNum, kind: "import", typeOnly: false });
    } else {
      const impMatch = /^import\s+([\w.]+)/.exec(trimmed);
      if (impMatch?.[1]) {
        references.push({ specifier: impMatch[1], line: lineNum, kind: "import", typeOnly: false });
      }
    }

    const defMatch = /^(?:async\s+)?def\s+([a-zA-Z_]\w*)\s*\(/.exec(raw);
    if (defMatch?.[1]) {
      symbols.push({
        name: defMatch[1],
        kind: "function",
        exported: !defMatch[1].startsWith("_"),
        line: lineNum,
        endLine: lineNum,
      });
    }

    const classMatch = /^class\s+([a-zA-Z_]\w*)/.exec(raw);
    if (classMatch?.[1]) {
      symbols.push({
        name: classMatch[1],
        kind: "class",
        exported: !classMatch[1].startsWith("_"),
        line: lineNum,
        endLine: lineNum,
      });
    }

    const routeMatch =
      /^@(?:app|router|bp)\.(get|post|put|patch|delete|route)\(\s*["']([^"']+)["']/i.exec(trimmed);
    if (routeMatch?.[1] && routeMatch[2]) {
      routes.push({
        method: routeMatch[1].toUpperCase(),
        path: routeMatch[2],
        file: path,
        line: lineNum,
        framework: "Python Web Framework",
      });
    }
  });

  return {
    references: references.slice(0, IMPACT_LIMITS.maxImportsPerFile),
    symbols: symbols.slice(0, 80),
    routes,
    diagnostics: [],
    linesOfCode: lines.length,
  };
}

/** Parses dependency manifests safely without executing scripts. */
export function parseManifest(path: string, text: string, lockfiles: string[]): ManifestInfo {
  const name = path.split("/").pop()?.toLowerCase() ?? "";
  if (name === "package.json") {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const toStrRecord = (val: unknown): Record<string, string> => {
        if (!val || typeof val !== "object" || Array.isArray(val)) return {};
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(val)) {
          if (typeof v === "string") out[k] = v;
        }
        return out;
      };
      const packageManager = lockfiles.some((l) => l.endsWith("pnpm-lock.yaml"))
        ? "pnpm"
        : lockfiles.some((l) => l.endsWith("yarn.lock"))
          ? "yarn"
          : lockfiles.some((l) => l.endsWith("bun.lockb") || l.endsWith("bun.lock"))
            ? "bun"
            : lockfiles.some((l) => l.endsWith("package-lock.json"))
              ? "npm"
              : undefined;
      return {
        path,
        ecosystem: "node",
        packageManager,
        name: typeof parsed.name === "string" ? parsed.name : undefined,
        version: typeof parsed.version === "string" ? parsed.version : undefined,
        dependencies: toStrRecord(parsed.dependencies),
        devDependencies: toStrRecord(parsed.devDependencies),
        scripts: toStrRecord(parsed.scripts),
      };
    } catch {
      return {
        path,
        ecosystem: "node",
        dependencies: {},
        devDependencies: {},
        scripts: {},
        parseError: "Malformed JSON in package.json.",
      };
    }
  }

  if (name === "requirements.txt") {
    const dependencies: Record<string, string> = {};
    for (const line of text.split(/\r?\n/)) {
      const clean = line.split("#")[0]?.trim();
      if (!clean) continue;
      const match = /^([a-zA-Z0-9_.-]+)\s*([=<>!~]=?.*)?$/.exec(clean);
      if (match?.[1]) dependencies[match[1]] = match[2]?.trim() || "*";
    }
    return { path, ecosystem: "python", dependencies, devDependencies: {}, scripts: {} };
  }

  if (name === "pyproject.toml") {
    const dependencies: Record<string, string> = {};
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*["']([a-zA-Z0-9_.-]+)([^"']*)["']/.exec(line);
      if (match?.[1]) dependencies[match[1]] = match[2]?.trim() || "*";
    }
    return { path, ecosystem: "python", dependencies, devDependencies: {}, scripts: {} };
  }

  if (name === "go.mod") {
    const dependencies: Record<string, string> = {};
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*([a-zA-Z0-9.-]+\/[^\s]+)\s+(v[\d.]+[^\s]*)/.exec(line);
      if (match?.[1] && match[2]) dependencies[match[1]] = match[2];
    }
    return { path, ecosystem: "go", dependencies, devDependencies: {}, scripts: {} };
  }

  return { path, ecosystem: "other", dependencies: {}, devDependencies: {}, scripts: {} };
}

/** Detects frameworks and tooling from parsed manifests and root configuration clues. */
export function detectFrameworks(
  manifests: ManifestInfo[],
  allPaths: string[],
): { name: string; category: string; evidence: string }[] {
  const found: { name: string; category: string; evidence: string }[] = [];
  const seen = new Set<string>();
  const add = (name: string, category: string, evidence: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    found.push({ name, category, evidence });
  };

  for (const manifest of manifests) {
    const deps = { ...manifest.dependencies, ...manifest.devDependencies };
    const checks: [string, string, string][] = [
      ["next", "Next.js", "Full-stack React framework"],
      ["react", "React", "UI library"],
      ["vue", "Vue", "UI framework"],
      ["express", "Express", "Node.js HTTP framework"],
      ["fastify", "Fastify", "Node.js HTTP framework"],
      ["hono", "Hono", "Web standard server framework"],
      ["prisma", "Prisma", "Database ORM"],
      ["@prisma/client", "Prisma", "Database ORM"],
      ["drizzle-orm", "Drizzle ORM", "TypeScript SQL ORM"],
      ["mongoose", "Mongoose", "MongoDB ODM"],
      ["pg", "PostgreSQL", "Database driver"],
      ["next-auth", "Auth.js / NextAuth", "Authentication"],
      ["@supabase/supabase-js", "Supabase", "Backend / Database SDK"],
      ["tailwindcss", "Tailwind CSS", "Utility CSS"],
      ["vitest", "Vitest", "Unit & integration testing"],
      ["jest", "Jest", "Testing framework"],
      ["@playwright/test", "Playwright", "End-to-end testing"],
      ["zod", "Zod", "Runtime schema validation"],
      ["fastapi", "FastAPI", "Python web API framework"],
      ["django", "Django", "Python web framework"],
      ["flask", "Flask", "Python web framework"],
      ["sqlalchemy", "SQLAlchemy", "Python ORM"],
      ["pytest", "pytest", "Python testing"],
    ];
    for (const [pkg, label, category] of checks) {
      if (deps[pkg] || deps[pkg.toLowerCase()]) {
        add(label, category, `${manifest.path} (${pkg})`);
      }
    }
  }

  if (allPaths.some((p) => /(?:^|\/)next\.config\./i.test(p))) {
    add("Next.js", "Full-stack React framework", "next.config.*");
  }
  if (allPaths.some((p) => /(?:^|\/)tsconfig\.json$/i.test(p))) {
    add("TypeScript", "Static typing", "tsconfig.json");
  }
  if (allPaths.some((p) => /(?:^|\/)dockerfile$/i.test(p))) {
    add("Docker", "Containerization", "Dockerfile");
  }
  if (allPaths.some((p) => p.startsWith(".github/workflows/"))) {
    add("GitHub Actions", "CI/CD automation", ".github/workflows/");
  }

  return found;
}
