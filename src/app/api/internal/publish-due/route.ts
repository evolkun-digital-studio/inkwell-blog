import { getDb } from "@/db";
import { authorizeScheduledPublish, publishDuePosts } from "@/lib/scheduled-publishing";

export async function POST(req: Request) {
  if (!authorizeScheduledPublish(req)) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const published = await publishDuePosts(await getDb());
  return Response.json({ ok: true, published }, { headers: { "Cache-Control": "no-store" } });
}
