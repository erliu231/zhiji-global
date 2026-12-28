import { env } from "cloudflare:workers";
import { identify, json, readBody, sameSiteJSON } from "@/lib/member";
import {
  digest,
  lifetime,
  newCode,
  validLimit,
  type Invite,
} from "@/lib/invites";
import { seedInvites } from "@/lib/invite-store";
import { safeText } from "@/lib/community";
export const dynamic = "force-dynamic";
const denied = () => json({ error: "仅管理员可管理邀请" }, 403);
async function owner(request: Request) {
  const m = await identify(request);
  return m?.admin && request.headers.get("x-zhiji-member") === m.key;
}
export async function GET(request: Request) {
  if (!(await owner(request))) return denied();
  const db = env.DB;
  if (!db) return json({ error: "服务暂时不可用" }, 503);
  await seedInvites(db);
  const rows = await db
    .prepare(
      `SELECT i.id,i.label,i.issued,i.slots,i.revoked,i.expires,
    (SELECT count(*) FROM beta_passes p WHERE p.invite=i.id) AS used FROM beta_invites i
    ORDER BY i.revoked IS NULL DESC,i.expires>? DESC,i.issued DESC`,
    )
    .bind(Date.now())
    .all<Invite>();
  return json({ rows: rows.results });
}
export async function POST(request: Request) {
  const raw = await readBody(request, 1000);
  if (!sameSiteJSON(request) || !(await owner(request))) return denied();
  const db = env.DB;
  if (!db) return json({ error: "服务暂时不可用" }, 503);
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw || "");
  } catch {
    return json({ error: "请求格式有误" }, 400);
  }
  if (data?.action === "revoke" && typeof data.id === "string") {
    const r = await db
      .prepare(
        "UPDATE beta_invites SET revoked=? WHERE id=? AND revoked IS NULL",
      )
      .bind(Date.now(), data.id)
      .run();
    return r.meta.changes
      ? json({ ok: true })
      : json({ error: "该邀请已撤销或不存在" }, 404);
  }
  if (
    data?.action !== "create" ||
    !validLimit(data.days, 30) ||
    !validLimit(data.slots, 100)
  )
    return json({ error: "名额限 1–100 个，有效期为 1–30 天" }, 400);
  let label: string;
  try {
    label = safeText(data.label, 30);
  } catch {
    return json({ error: "请填写 1–30 字的批次名称，避免使用个人信息" }, 400);
  }
  const code = newCode(),
    id = crypto.randomUUID(),
    now = Date.now(),
    expires = now + data.days * lifetime;
  await db
    .prepare(
      "INSERT INTO beta_invites(id,digest,label,slots,issued,expires) VALUES (?,?,?,?,?,?)",
    )
    .bind(id, await digest("join", code), label, data.slots, now, expires)
    .run();
  return json({ ok: true, code, id, expires });
}
