import type { Brand, Entry, Source } from "./catalog.ts";

// Only a successful poll establishes a baseline for that source on this device.
export type History = Partial<Record<Source, string[]>>;
export type Scope = "all" | "following" | "off";
export function newReleases(
  history: History,
  received: Entry[],
  successful: Source[],
  scope: Scope,
  follow: Brand[],
) {
  const updated = { ...history };
  const alerts: Entry[] = [];
  const seen = new Set(Object.values(history).flat());
  for (const source of successful) {
    const known = new Set(history[source] || []);
    const initial = !Object.hasOwn(history, source);
    for (const item of received) {
      if (item.source !== source) continue;
      const key = item.releaseKey || item.id;
      if (known.has(key)) continue;
      known.add(key);
      if (
        !initial &&
        !seen.has(key) &&
        (scope === "all" ||
          (scope === "following" && follow.includes(item.brand)))
      )
        alerts.push(item);
      seen.add(key);
    }
    updated[source] = Array.from(known).slice(-750);
  }
  return { updated, alerts };
}

// Stable versions can appear in a GitHub feed and in the vendor's changelog.
export function mergeEntries(previous: Entry[], incoming: Entry[]) {
  const entries = new Map<string, Entry>();
  for (const item of [...previous, ...incoming]) {
    const key = item.releaseKey || item.id;
    const first = entries.get(key);
    if (first && first.source !== item.source) continue;
    entries.set(
      key,
      first ? { ...item, id: first.id, date: first.date } : item,
    );
  }
  return Array.from(entries.values());
}
