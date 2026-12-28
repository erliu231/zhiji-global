import { env } from "cloudflare:workers";
import { identify, readBody } from "@/lib/member";
import { isWatchId } from "@/lib/watch";
import { brands } from "@/lib/catalog";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(request: Request) {
  const member = await identify(request);
  if (member && request.headers.get("x-zhiji-member") !== member.key)
    return json({ error: "请刷新页面以确认当前账号" }, 409);
  const user = member?.id;
  if (!user || !env.DB) return json({ error:"需要有效邀请" },401);
  const { results } = await env.DB.prepare(
    "SELECT kind,item FROM marks WHERE user_id=?",
  )
    .bind(user)
    .all<{ kind: string; item: string }>();
  return json({
    follow: results.filter((r) => r.kind === "follow").map((r) => r.item),
    watch: results.filter((r) => r.kind === "watch").map((r) => r.item),
    save: results.filter((r) => r.kind === "save").map((r) => r.item),
  });
}

export async function POST(request: Request) {
  const raw = await readBody(request, 1500);
  if (raw === null) return json({}, 413);
  const member = await identify(request);
  if (member && request.headers.get("x-zhiji-member") !== member.key)
    return json({ error: "请刷新页面以确认当前账号" }, 409);
  const user = member?.id;
  if (!user || !env.DB) return json({ local: true }, 401);
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    (request.headers.get("sec-fetch-site") &&
      request.headers.get("sec-fetch-site") !== "same-origin")
  )
    return json({}, 403);
  let op: {
    kind: string;
    key: string;
    on: boolean;
  } | null;
  try {
    op = JSON.parse(raw);
  } catch {
    return json({}, 400);
  }
  if (
    !op ||
    typeof op.on !== "boolean" ||
    typeof op.key !== "string" ||
    !(
      (op.kind === "follow" && brands.some((b) => b === op.key)) ||
      (op.kind === "watch" && isWatchId(op.key)) ||
      (op.kind === "save" &&
        /^[a-z]+-20\d\d-\d\d-\d\d-[a-z0-9-]{1,90}$/.test(op.key))
    )
  )
    return json({}, 400);
  await env.DB.prepare(
    op.on
      ? "INSERT OR IGNORE INTO marks(user_id,kind,item) VALUES(?,?,?)"
      : "DELETE FROM marks WHERE user_id=? AND kind=? AND item=?",
  )
    .bind(user, op.kind, op.key)
    .run();
  return json({ ok: true });
}
