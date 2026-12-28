import { identify, json } from "@/lib/member";
import { loadInviteBatch } from "@/lib/invite-store";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  // Provision pending invites without claiming any of their seats.
  await loadInviteBatch().catch(() => console.warn("未能导入预设邀请"));
  const member = await identify(request);
  if (!member)
    return json({
      key: "",
      admin: false,
      byline: "",
      expires: 0,
      signedIn: !!request.headers.get("oai-authenticated-user-id"),
    });
  const { key, admin, byline, expires } = member;
  return json({ key, admin, byline, expires, linked: member.linked, signedIn: member.signedIn });
}
