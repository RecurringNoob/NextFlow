import { createHash } from "crypto";

// Bump when a node's behaviour changes, so old results are not reused
const CACHE_VERSION = 1;

/** Stable JSON: object keys sorted, array order kept. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Includes the user ID, so results are never shared between users. */
export function buildCacheKey(userId: string, nodeType: string, params: unknown): string {
  return createHash("sha256")
    .update(stableStringify([CACHE_VERSION, userId, nodeType, params]))
    .digest("hex");
}
