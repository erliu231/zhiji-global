import { env } from "cloudflare:workers";
import { sections, sectionIndex, claimWindow } from "@/lib/coverage";
import { readRanking } from "@/lib/readRanking";
import { readFeed } from "@/lib/readFeed";
import type { Health } from "@/lib/monitor";

export const dynamic = "force-dynamic";
const send = (result: unknown, status = 200) =>
  Response.json(result, { status, headers: { "Cache-Control": "no-store" } });

// Read-through cache for the public coverage counter. The server fetches
// allowlisted public sources itself. Neither member content nor feed items
// are returned here. A simultaneous read cannot start a second refresh.
export async function GET(request: Request) {
  const db = env.DB;
  if (!db) return send({ unavailable: true }, 503);
  const url = new URL(request.url);
  const part = url.searchParams.get("part");
  if (part !== null) {
    const section = sections[sectionIndex(part)];
    if (!section || url.searchParams.size !== 1) return send({},400);
    const claim = await db.prepare(claimWindow).bind(part, Date.now()).run();
    if (claim.meta.changes) {
      await Promise.all(section.paths.map(async path => {
        const internal = new Request(new URL(path, url.origin));
        const res = path.startsWith("/api/feed") ? await readFeed(internal) : await readRanking(internal);
        await res.body?.cancel();
        if (!res.ok) throw Error("Source unavailable");
      }));
    }
  }
  const health = await db.prepare("SELECT id,attempted,succeeded,failures FROM source_health").all<Health>();
  const checks = await db.prepare("SELECT part,started FROM check_windows").all<{part:string;started:number}>();
  const statuses = new Map(health.results.map(h => [h.id,h]));
  const parts = sections.map(({ids},i) => {
    const rows = ids.map(id => statuses.get(id));
    return {
      part:i,
      total:ids.length,
      verified:rows.filter(r => r?.succeeded && !r.failures).length,
      repeated:rows.filter(r => r && r.failures >= 3).length,
      lastSuccess:Math.max(...rows.map(r => r?.succeeded || 0)),
      checked:checks.results.find(c => c.part === String(i))?.started || 0,
    };
  });
  return send({ parts: part === null ? parts : [parts[Number(part)]] });
}
