const supported = /\.(?:[cm]?[jt]s|[jt]sx)$/i;
export function isSourcePath(path: string) {
  return supported.test(path) && !/\.d\.[cm]?ts$/i.test(path);
}
export function isTestPath(path: string) {
  return /(?:^|\/)(?:__tests__|tests?|specs?|e2e)(?:\/|$)|\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(
    path,
  );
}
export function excludedPath(path: string) {
  return (
    /(?:^|\/)(?:node_modules|vendor|dist|build|coverage|\.next|\.git|generated|__generated__)(?:\/|$)/i.test(
      path,
    ) || /(?:\.min\.[jt]s|\.d\.[cm]?ts)$/i.test(path)
  );
}
export function normalizePath(path: string): string | null {
  if (path.startsWith("/") || path.includes("\\") || /[\x00-\x1f]/.test(path)) return null;
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}
export function dirname(path: string) {
  return path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
}

export type AliasConfig = { baseUrl: string; paths: Record<string, string[]>; hasBaseUrl: boolean };
export const EMPTY_ALIASES: AliasConfig = { baseUrl: "", paths: {}, hasBaseUrl: false };

export function resolveLocalImport(
  from: string,
  specifier: string,
  files: Set<string>,
  config: AliasConfig = EMPTY_ALIASES,
): { target: string | null; reason: string } {
  const candidates: string[] = [];
  let local = specifier.startsWith(".");
  if (local) candidates.push(`${dirname(from)}/${specifier}`.replace(/^\//, ""));
  else {
    const aliases = Object.entries(config.paths).sort(
      (a, b) => b[0].replace("*", "").length - a[0].replace("*", "").length,
    );
    for (const [pattern, replacements] of aliases) {
      const parts = pattern.split("*");
      const prefix = parts[0]!;
      const suffix = parts[1] ?? "";
      if (
        parts.length > 2 ||
        (parts.length === 1
          ? pattern !== specifier
          : !specifier.startsWith(prefix) ||
            !specifier.endsWith(suffix) ||
            specifier.length < prefix.length + suffix.length)
      )
        continue;
      local = true;
      const middle =
        parts.length === 1
          ? ""
          : specifier.slice(prefix.length, specifier.length - suffix.length || undefined);
      for (const replacement of replacements)
        candidates.push(
          [config.baseUrl, replacement.replace("*", middle)].filter(Boolean).join("/"),
        );
      break;
    }
    if (config.hasBaseUrl) candidates.push([config.baseUrl, specifier].filter(Boolean).join("/"));
  }
  for (const candidate of candidates) {
    const clean = normalizePath(candidate);
    if (clean === null) continue;
    const variants = [clean];
    if (/\.(?:js|jsx|mjs|cjs)$/.test(clean)) {
      const root = clean.replace(/\.[^.]+$/, "");
      variants.unshift(
        ...(/\.mjs$/.test(clean)
          ? [`${root}.mts`]
          : /\.cjs$/.test(clean)
            ? [`${root}.cts`]
            : [`${root}.ts`, `${root}.tsx`]),
      );
    }
    if (!/\.[^/]+$/.test(clean))
      variants.push(
        ...[".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].map(
          (extension) => `${clean}${extension}`,
        ),
        ...[".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].map(
          (extension) => `${clean}/index${extension}`,
        ),
      );
    const target = variants.find((path) => files.has(path));
    if (target)
      return { target, reason: "Resolved against a source file in the pinned repository tree." };
  }
  return {
    target: null,
    reason: local
      ? "Local or aliased module was not found in the bounded source inventory; custom resolution is not evaluated."
      : "External package, Node builtin, or unsupported alias; package exports and installed dependencies are not inspected.",
  };
}
