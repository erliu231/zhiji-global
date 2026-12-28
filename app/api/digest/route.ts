import { env } from "cloudflare:workers";
import { identify, readBody, sameSiteJSON } from "@/lib/member";
import { beijingDay, sourceIds, type Entry, type Source } from "@/lib/catalog";
import { editions } from "@/lib/editions";
import { priorityReason, ranked, shiftDay, type Reading } from "@/lib/insight";
import { mergeEntries } from "@/lib/reminders";
import { validateBrief, editorialGuide } from "@/lib/briefs";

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
  const member=await identify(req);
  if(!member || req.headers.get("x-zhiji-member")!==member.key) return json({error:"需要有效邀请"},401);
  if (!env.DB) return json({ editions: [] }, 503);
  const today = beijingDay();
  if (new URL(req.url).searchParams.has("prepare")) {
    if (!member.admin) return json({error:"仅管理员可访问"},403);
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
  // Send the source metadata with the issue. A failed feed request on a
  // new device must not strip articles from an already published digest.
  const known = new Map((await records()).map((e) => [e.id, e]));
  return json({
    editions: rows.results.map((row) => {
      const items: Reading[] = JSON.parse(row.items);
      const selected = items.flatMap(({ id }) => {
        const entry = known.get(id);
        return entry?.date === row.date ? [entry] : [];
      });
      return { ...row, items, records: selected };
    }),
  });
}

export async function POST(req: Request) {
  const raw = await readBody(req, 240000);
  const member=await identify(req);
  if(!member?.admin || req.headers.get("x-zhiji-member")!==member.key || !sameSiteJSON(req)) return json({error:"仅管理员可发布"},403);
  if (!env.DB) return json({ error: "数据库不可用" }, 503);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return json({ error: "仅接受 JSON" }, 415);
  if (raw === null) return json({ error: "内容过长" }, 413);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return json({ error: "请检查内容格式" }, 400);
  }
  const brief = validateBrief(data, await records(), beijingDay());
  if (!brief) return json({ error: "检查日期、条目编号及中文内容。导读省略总数，正文不含采集状态。版本速览的 format 仅填 version，其余不传。" }, 400);
  await env
    .DB!.prepare(
      "INSERT INTO morning_briefs(date,lead,items,updated) VALUES(?,?,?,?) ON CONFLICT(date) DO UPDATE SET lead=excluded.lead,items=excluded.items,updated=excluded.updated",
    )
    .bind(brief.date, brief.lead, JSON.stringify(brief.items), Date.now())
    .run();
  return json({ ok: true, date: brief.date, count: brief.items.length });
}
