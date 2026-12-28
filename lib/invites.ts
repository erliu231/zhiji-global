export const lifetime = 86400000;
export const validCode = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
export function newCode() {
  return btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export async function digest(
  domain: "pass" | "join" | "member",
  value: string,
) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("zhiji41:" + domain + ":" + value),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export type Invite = {
  id: string;
  label: string;
  issued: number;
  expires: number;
  slots: number;
  used: number;
  revoked: number | null;
};
export function validLimit(value: unknown, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= max
  );
}
export function inviteState(
  invite: Pick<Invite, "expires" | "revoked" | "slots" | "used">,
  now = Date.now(),
) {
  return invite.revoked
    ? "已撤销"
    : invite.expires <= now
      ? "已过期"
      : invite.used >= invite.slots
        ? "已领完"
        : "可领取";
}
// This single statement checks availability and claims a seat without a read/write race.
export const claimSeat = `INSERT OR IGNORE INTO beta_passes(digest,invite,user_id,created)
 SELECT ?,i.id,?,? FROM beta_invites i WHERE i.digest=? AND i.revoked IS NULL AND i.expires>?
 AND (SELECT count(*) FROM beta_passes p WHERE p.invite=i.id)<i.slots`;
