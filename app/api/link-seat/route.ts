import { env } from "cloudflare:workers";
import { identify, json, readBody, sameSiteJSON } from "@/lib/member";
import { digest, validCode } from "@/lib/invites";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const body = await readBody(req, 64);
  if (body !== "{}") return json({}, 400);
  const account = req.headers.get("oai-authenticated-user-id");
  const pass = req.headers.get("x-zhiji-pass");
  const member = await identify(req);
  if (!sameSiteJSON(req) || !account || !env.DB || !validCode(pass) ||
    !member || member.admin || member.key !== req.headers.get("x-zhiji-member"))
    return json({error:"请在最初领取邀请的浏览器里登录后再试。"}, 403);

  // No client-selected account or seat, no reassignment of a live link.
  const now = Date.now();
  const [, result] = await env.DB.batch([
    env.DB.prepare(`DELETE FROM linked_seats WHERE account=? AND NOT EXISTS
      (SELECT 1 FROM beta_passes p JOIN beta_invites i ON i.id=p.invite
       WHERE p.user_id=linked_seats.member AND i.expires>? AND i.revoked IS NULL)`)
      .bind(account, now),
    env.DB.prepare(`INSERT OR IGNORE INTO linked_seats(account,member)
      SELECT ?,p.user_id FROM beta_passes p JOIN beta_invites i ON i.id=p.invite
      WHERE p.user_id=? AND p.digest=? AND i.revoked IS NULL AND i.expires>?`)
      .bind(account, member.id, await digest("pass", pass), now),
  ]);
  if (!result.meta.changes)
    return json({error:"该账号或内测身份已有绑定，原绑定保持不变。"}, 409);
  return json({ok:true});
}
