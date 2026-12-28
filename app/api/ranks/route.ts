import { readRanking } from "@/lib/readRanking";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return readRanking(request);
}
