import { identify, json } from "@/lib/member";
import { readRanking } from "@/lib/readRanking";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const member = await identify(request);
  if (!member || request.headers.get("x-zhiji-member")!==member.key) return json({error:"需要有效邀请"},401);
  return readRanking(request);
}
