import { env } from "cloudflare:workers";
import { identify } from "@/lib/member";
import { sources } from "@/lib/catalog";
import { repositories } from "@/lib/scores";
import { provenance, type SourceKey } from "@/lib/rank";
import type { Health } from "@/lib/monitor";
export const dynamic = "force-dynamic";

function name(id: string): string {
  if (Object.hasOwn(sources, id)) return sources[id as keyof typeof sources].name;
  const key = id.slice("v3-board:".length) as SourceKey;
  if (Object.hasOwn(provenance, key)) return provenance[key][0];
  const start = Number(id.slice("v3-board:feed".length)) * 5;
  return repositories.slice(start,start+5).map(r=>r.name).join("、");
}
export async function GET(request: Request) {
  const member = await identify(request);
  if (!member?.admin || request.headers.get("x-zhiji-member") !== member.key)
    return new Response(null, {status:403});
  if (!env.DB) return new Response(null,{status:503});
  const rows = await env.DB.prepare("SELECT id,attempted,succeeded,failures FROM source_health ORDER BY failures DESC,attempted DESC").all<Health>();
  return Response.json(rows.results.map(r=>({...r,name:name(r.id)})), {
    headers:{"Cache-Control":"private, no-store"},
  });
}
