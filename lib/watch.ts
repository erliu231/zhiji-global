import { brands } from "./catalog.ts";
import { products } from "./products.ts";

const productIds = new Set<string>([...brands, ...products.map(p => p.id)]);
export function isWatchId(id: unknown): id is string {
  return typeof id === "string" && id.length <= 240 &&
    (productIds.has(id) || /^[mast]:[^\x00-\x1f\x7f<>]+$/u.test(id));
}

// Import each device's old stars once. Never resurrect a removed star on reload.
export function oldStars(raw: unknown, pending: { kind: string; key: string }[]) {
  const queued = new Set(pending.filter(op => op.kind === "watch").map(op => op.key));
  return Array.isArray(raw)
    ? [...new Set(raw.filter(isWatchId))].filter(key => !queued.has(key))
    : [];
}
