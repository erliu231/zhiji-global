import { env } from "cloudflare:workers";
import { beijingDay, sourceIds, type Entry, type Source } from "@/lib/catalog";
import { editions } from "@/lib/editions";
import { priorityReason, ranked, shiftDay } from "@/lib/insight";
import { mergeEntries } from "@/lib/reminders";
import { serviceRequest, validateBrief, editorialGuide } from "@/lib/briefs";

export const dynamic = "force-dynamic";
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
async function records() {
  const rows = await env
    .DB!.prepare("SELECT id, payload FROM source_cache WHERE id NOT LIKE 'v3-board:%'")
    .all<{ id: Source; payload: string }>();
  const sourceItems = rows.results
    .filter((row) => sourceIds.includes(row.id))
    .flatMap((row) => JSON.parse(row.payload) as Entry[]);
  return mergeEntries(editions, sourceItems);
}
export async function GET(req: Request) {
  if (!env.DB) return json({ editions: [] }, 503);
  const today = beijingDay();
  if (new URL(req.url).searchParams.has("prepare")) {
    if (!serviceRequest(req)) return json({ error: "需要站点服务授权" }, 403);
    const date = shiftDay(today, -1);
    const list = ranked((await records()).filter((e) => e.date === date));
    return json({
      instructions: editorialGuide,
      date,
      items: list.map(
        ({ id, brand, version, title, summary, note, url, kind }, i) => ({
          id,
          brand,
          version,
          title,
          summary,
          note,
          url,
          kind,
          reason: priorityReason(list[i]),
        }),
      ),
    });
  }
  const rows = await env
    .DB!.prepare(
      "SELECT date,lead,items FROM morning_briefs ORDER BY date DESC LIMIT 31",
    )
    .all<{ date: string; lead: string; items: string }>();
  return json({
    editions: rows.results.map((row) => ({
      ...row,
      items: JSON.parse(row.items),
    })),
  });
}

export async function POST(req: Request) {
  if (!serviceRequest(req)) return json({ error: "需要站点服务授权" }, 403);
  if (!env.DB) return json({ error: "数据库不可用" }, 503);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return json({ error: "仅接受 JSON" }, 415);
  if (Number(req.headers.get("content-length")) > 240000)
    return json({ error: "内容过长" }, 413);
  const raw = await req.text();
  if (raw.length > 240000) return json({ error: "内容过长" }, 413);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return json({ error: "请检查内容格式" }, 400);
  }
  const brief = validateBrief(data, await records(), beijingDay());
  if (!brief) return json({ error: "检查早报日期、条目编号和中文内容" }, 400);
  await env
    .DB!.prepare(
      "INSERT INTO morning_briefs(date,lead,items,updated) VALUES(?,?,?,?) ON CONFLICT(date) DO UPDATE SET lead=excluded.lead,items=excluded.items,updated=excluded.updated",
    )
    .bind(brief.date, brief.lead, JSON.stringify(brief.items), Date.now())
    .run();
  return json({ ok: true, date: brief.date, count: brief.items.length });
}
