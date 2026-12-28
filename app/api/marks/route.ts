import { env } from "cloudflare:workers";
import { isWatchId } from "@/lib/watch";
import { brands } from "@/lib/catalog";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(request: Request) {
  const user = request.headers.get("oai-authenticated-user-id");
  if (!user || !env.DB) return json({ local: true });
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
  const user = request.headers.get("oai-authenticated-user-id");
  if (!user || !env.DB) return json({ local: true }, 401);
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    (request.headers.get("sec-fetch-site") &&
      request.headers.get("sec-fetch-site") !== "same-origin")
  )
    return json({}, 403);
  const op = (await request.json().catch(() => null)) as {
    kind: string;
    key: string;
    on: boolean;
  } | null;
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
