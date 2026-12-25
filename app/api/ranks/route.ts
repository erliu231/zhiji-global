import { env } from "cloudflare:workers";
import base from "@/lib/rank-data.json";
import { collectRank, repositories, releases } from "@/lib/scores";
import {
  sources,
  provenance,
  type SourceKey,
  type Release,
  type Packet,
} from "@/lib/rank";
export const dynamic = "force-dynamic";
type Batch =
  | Packet
  | { checked: number; at: number; rows: Release[]; missing?: string[] };
const seed = base as unknown as Record<string, Batch>;
async function read(url: string) {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(13500),
    headers: { Accept: "*/*", "User-Agent": "Zhiji/3.0 (release tracker)" },
  });
  if (!res.ok || Number(res.headers.get("content-length")) > 8000000)
    throw Error("unavailable");
  const raw = await res.text();
  if (raw.length > 8000000) throw Error("oversize");
  return raw;
}
const send = (json: unknown, status = 200) =>
  Response.json(json, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(request: Request) {
  const source = new URL(request.url).searchParams.get("source") || "";
  if (source === "snapshot") return send(seed);
  if (!Object.hasOwn(seed, source)) return send({ error: "未知榜单" }, 400);
  const key = source as SourceKey;
  const rank = sources.includes(key);
  const ttl = 60000 * (rank ? provenance[key][2] : 180);
  const now = Date.now(),
    id = "v3-board:" + source;
  let cache: Batch | undefined;
  try {
    const row = await env.DB?.prepare(
      "SELECT payload FROM source_cache WHERE id=?",
    )
      .bind(id)
      .first<{ payload: string }>();
    if (row) cache = JSON.parse(row.payload);
  } catch {}
  if (
    cache &&
    "missing" in cache &&
    cache.missing?.length &&
    cache.checked > now - 300000
  )
    return send(cache);
  if (
    cache &&
    !("missing" in cache && cache.missing?.length) &&
    cache.checked > now - ttl &&
    cache.at >= seed[source].at
  )
    return send(cache);
  const backup = cache && cache.at > seed[source].at ? cache : seed[source];
  try {
    let packet: Batch;
    if (rank) packet = await collectRank(key, read, now);
    else {
      const i = Number(source.slice(4)) * 5;
      const batch = repositories.slice(i, i + 5);
      const missing: string[] = [];
      const rows = (
        await Promise.all(
          batch.map(async (p) => {
            try {
              return releases(p, await read(p.url + ".atom"));
            } catch (err) {
              missing.push(p.id);
              console.warn(
                "release feed unavailable",
                p.repo,
                err instanceof Error ? err.name : "failure",
              );
              return (backup.rows as Release[]).filter((x) => x.id === p.id);
            }
          }),
        )
      ).flat();
      packet = { at: now, checked: now, rows, missing };
    }
    if (!packet.rows.length || packet.at < backup.at)
      throw Error("lower watermark");
    if (env.DB)
      await env.DB.prepare(
        "INSERT INTO source_cache (id,checked,payload) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET checked=excluded.checked, payload=excluded.payload WHERE excluded.checked>source_cache.checked",
      )
        .bind(id, now, JSON.stringify(packet))
        .run()
        .catch(() => null);
    return send(packet);
  } catch {
    return send({ ...backup, fallback: true });
  }
}
