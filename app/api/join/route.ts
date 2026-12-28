import { env } from "cloudflare:workers";
import { identify, json, readBody, sameSiteJSON } from "@/lib/member";
import { claimSeat, digest, validCode } from "@/lib/invites";
import { seedInvites } from "@/lib/invite-store";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const raw = await readBody(request, 512);
  if (!sameSiteJSON(request)) return json({ error: "请从邀请页面进入" }, 403);
  const db = env.DB;
  if (!db) return json({ error: "暂时无法领取，请稍后重试" }, 503);
  const pass = request.headers.get("x-zhiji-pass");
  let code: unknown;
  try {
    code = JSON.parse(raw || "")?.code;
  } catch {
    code = null;
  }
  if (!validCode(code) || !validCode(pass))
    return json({ error: "邀请链接不完整，请复制完整链接后重试" }, 400);
  const active = await identify(request);
  if (active) return json({ ok: true });
  const invite = await digest("join", code);
  await seedInvites(db, invite);
  const now = Date.now();
  const result = await db
    .prepare(claimSeat)
    .bind(
      await digest("pass", pass),
      "guest:" + crypto.randomUUID(),
      now,
      invite,
      now,
    )
    .run();
  if (result.meta.changes || (await identify(request)))
    return json({ ok: true });
  const row = await db
    .prepare("SELECT expires,revoked FROM beta_invites WHERE digest=?")
    .bind(invite)
    .first<{ expires: number; revoked: number | null }>();
  if (!row || row.revoked || row.expires <= Date.now())
    return json({ error: "邀请已失效，请向邀请人索取新链接" }, 410);
  return json({ error: "本批名额已领完，请向邀请人索取新链接" }, 409);
}
