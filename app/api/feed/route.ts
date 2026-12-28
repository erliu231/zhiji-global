import { readFeed } from "@/lib/readFeed";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return readFeed(request);
}
