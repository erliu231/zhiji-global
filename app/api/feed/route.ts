import { env } from "cloudflare:workers";
import { existingReleases } from "@/lib/baseline";
import {
  newest,
  groups,
  sourceIds,
  type Entry,
  type Source,
} from "@/lib/catalog";
import { collect, through } from "@/lib/collect";

export const dynamic = "force-dynamic";
type Row = { id: Source; checked: number; payload: string };
export async function GET(request: Request) {
  const db = env.DB;
  const params = new URL(request.url).searchParams;
  const manual = params.get("refresh") === "1";
  const group = params.get("group");
  const ids = group === null ? sourceIds : groups[Number(group)];
  if (!ids) return Response.json({ error: "未知分组" }, { status: 400 });
  const maxAge = manual ? 60_000 : 600_000;
  const now = Date.now();
  const stored = await db
    ?.prepare("SELECT id, checked, payload FROM source_cache WHERE id NOT LIKE 'v3-board:%'")
    .all<Row>()
    .catch(() => null);
  const rows = new Map(stored?.results?.map((row) => [row.id, row]));
  const results = await Promise.all(
    ids.map(async (source) => {
      const row = rows.get(source);
      const previous = row
        ? (JSON.parse(row.payload) as Entry[]).filter(
            (entry) => entry.date > through && !(entry.releaseKey && existingReleases.has(entry.releaseKey)),
          )
        : [];
      const checked = row?.checked || 0;
      if (checked > now - maxAge)
        return { items: previous, status: { source, checked, ok: true } };
      try {
        const feed = await collect(source);
        const entries = new Map(previous.map((item) => [item.id, item]));
        const known = new Map(
          previous.filter((r) => r.releaseKey).map((r) => [r.releaseKey!, r]),
        );
        for (const item of feed) {
          if (
            item.date <= through ||
            (item.releaseKey && existingReleases.has(item.releaseKey))
          )
            continue;
          const first = item.releaseKey && known.get(item.releaseKey);
          if (first) {
            item.date = first.date;
            item.id = first.id;
          }
          entries.set(item.id, item);
        }
        const items = newest([...entries.values()]).slice(0, 300);
        if (db)
          await db
            .prepare(
              "INSERT INTO source_cache(id,checked,payload) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET checked=excluded.checked, payload=excluded.payload WHERE excluded.checked>source_cache.checked",
            )
            .bind(source, now, JSON.stringify(items))
            .run()
            .catch(() => console.warn("cache write failed", source));
        return { items, status: { source, checked: now, ok: true } };
      } catch (err) {
        console.warn(
          "source unavailable",
          source,
          err instanceof Error ? err.message : "",
        );
        return { items: previous, status: { source, checked, ok: false } };
      }
    }),
  );
  return Response.json(
    {
      items: newest(results.flatMap((r) => r.items)),
      status: results.map((r) => r.status),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
