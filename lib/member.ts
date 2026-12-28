import { env } from "cloudflare:workers";

import { digest, validCode } from "./invites";

// Site gateway identity is used only for the verified owner. A signed-in visitor
// from a different account still needs an active invitation like all other guests.
export async function identify(request: Request) {
  const user = request.headers.get("oai-authenticated-user-id");
  const email = request.headers
    .get("oai-authenticated-user-email")
    ?.trim()
    .toLowerCase();
  const owner = (env as unknown as { ZHIJI_ADMIN_EMAIL?: string })
    .ZHIJI_ADMIN_EMAIL;
  if (user && email && owner && email === owner.trim().toLowerCase()) {
    const id = "host:" + user;
    return {
      id,
      admin: true,
      byline: "智迹团队",
      key: await digest("member", id),
      expires: 0,
    };
  }
  const pass = request.headers.get("x-zhiji-pass");
  if (!env.DB) return null;
  // A new device can recover the same seat only after explicit linking on
  // the original device. Revocation and expiration apply to both methods.
  const seat = "SELECT p.user_id,i.expires,l.account FROM beta_passes p " +
    "JOIN beta_invites i ON p.invite=i.id LEFT JOIN linked_seats l ON p.user_id=l.member " +
    "WHERE i.revoked IS NULL AND i.expires>? AND ";
  type Seat = { user_id: string; expires: number; account: string | null };
  const row = (validCode(pass) && await env.DB.prepare(seat + "p.digest=?")
    .bind(Date.now(), await digest("pass", pass)).first<Seat>()) ||
    (user && await env.DB.prepare(seat + "l.account=?")
      .bind(Date.now(), user).first<Seat>());
  if (!row) return null;
  const key = await digest("member", row.user_id);
  return {
    id: row.user_id,
    admin: false,
    byline: "探索者 " + key.slice(-6).toUpperCase(),
    key,
    expires: row.expires,
    linked: !!row.account,
    signedIn: !!user,
  };
}

export function sameSiteJSON(request: Request) {
  return (
    [null, "same-origin"].includes(request.headers.get("sec-fetch-site")) &&
    /^application\/json(?:;|$)/i.test(request.headers.get("content-type") || "")
  );
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

// Bound incoming JSON even when a request doesn't declare its size.
export async function readBody(request: Request, max: number) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  let length = 0;
  const decoder = new TextDecoder();
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return body + decoder.decode();
    length += value.byteLength;
    if (length > max) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}
