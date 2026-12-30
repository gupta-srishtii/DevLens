import "server-only";

type CacheEntry = {
  text: string;
  htmlUrl: string | null;
  expiresAt: number;
};

const MAX_ENTRIES = 300;
const TTL_MS = 300_000;
const cache = new Map<string, CacheEntry>();

function keyFor(fullName: string, path: string): string {
  return `${fullName.toLowerCase()}:${path}`;
}

/** Stores public file text in a bounded server cache so repeated file previews avoid redundant GitHub calls. */
export function cachePublicFile(
  fullName: string,
  path: string,
  text: string,
  htmlUrl: string | null = null,
) {
  const key = keyFor(fullName, path);
  if (cache.has(key)) cache.delete(key);
  else if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { text, htmlUrl, expiresAt: Date.now() + TTL_MS });
}

export function getCachedPublicFile(fullName: string, path: string): CacheEntry | null {
  const key = keyFor(fullName, path);
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit;
}
