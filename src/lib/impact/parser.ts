import "server-only";
import ts from "typescript";
import type { ImportReference } from "./types";
import { IMPACT_LIMITS } from "./types";
import type { AliasConfig } from "./paths";
import { EMPTY_ALIASES, normalizePath } from "./paths";

export function parseImports(path: string, text: string) {
  const references: ImportReference[] = [];
  const warnings: string[] = [];
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  // The host is deliberately memory-only: no repository files, plugins or configs execute.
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
    .slice(0, 8)
    .map((item) => ts.flattenDiagnosticMessageText(item.messageText, " "));
  const stack: ts.Node[] = [source];
  let visited = 0;
  function add(
    node: ts.Node,
    literal: ts.Node | undefined,
    kind: ImportReference["kind"],
    typeOnly = false,
  ) {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    if (references.length >= IMPACT_LIMITS.maxImportsPerFile) {
      warnings.push(`Import limit (${IMPACT_LIMITS.maxImportsPerFile}) reached.`);
      return;
    }
    references.push({
      specifier: literal && ts.isStringLiteralLike(literal) ? literal.text : "<nonliteral>",
      line,
      kind,
      typeOnly,
    });
  }
  while (stack.length && visited++ < 30_000) {
    const node = stack.pop()!;
    if (ts.isImportDeclaration(node))
      add(node, node.moduleSpecifier, "import", Boolean(node.importClause?.isTypeOnly));
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier)
      add(node, node.moduleSpecifier, "re-export", node.isTypeOnly);
    else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    )
      add(node, node.moduleReference.expression, "require", node.isTypeOnly);
    else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
      add(node, node.argument.literal, "import-type", true);
    else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword)
        add(node, node.arguments[0], "dynamic-import");
      else if (ts.isIdentifier(node.expression) && node.expression.text === "require")
        add(node, node.arguments[0], "require");
    }
    ts.forEachChild(node, (child) => {
      stack.push(child);
    });
  }
  if (stack.length) warnings.push("AST traversal limit reached.");
  return { references, diagnostics: [...diagnostics, ...new Set(warnings)] };
}

export function parseAliases(text: string): { config: AliasConfig; warnings: string[] } {
  const result = ts.parseConfigFileTextToJson("tsconfig.json", text);
  if (result.error)
    return {
      config: EMPTY_ALIASES,
      warnings: ["Root TypeScript configuration could not be parsed; aliases are unavailable."],
    };
  const value = result.config as Record<string, unknown> | null;
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { config: EMPTY_ALIASES, warnings: ["Root TypeScript configuration is not an object."] };
  const options =
    value.compilerOptions && typeof value.compilerOptions === "object"
      ? (value.compilerOptions as Record<string, unknown>)
      : {};
  const baseUrl = typeof options.baseUrl === "string" ? normalizePath(options.baseUrl) : "";
  const warnings: string[] = [];
  if (value.extends)
    warnings.push("tsconfig extends is not followed; inherited aliases may be unresolved.");
  if (value.references)
    warnings.push("Project references and nested package configs are not followed.");
  if (baseUrl === null) warnings.push("Absolute or escaping baseUrl is unsupported.");
  const paths: Record<string, string[]> = Object.create(null);
  if (options.paths && typeof options.paths === "object" && !Array.isArray(options.paths)) {
    for (const [key, targets] of Object.entries(options.paths).slice(0, 50)) {
      if (Array.isArray(targets))
        paths[key] = targets.filter((item): item is string => typeof item === "string").slice(0, 5);
    }
  }
  return {
    config: {
      baseUrl: baseUrl ?? "",
      paths: baseUrl === null ? {} : paths,
      hasBaseUrl: typeof options.baseUrl === "string" && baseUrl !== null,
    },
    warnings,
  };
}
