import { getPostsByIds } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";

/** GET /api/posts?ids=a,b,c — published posts only (used by the Saved page). */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("ids") ?? "";
  const ids = [...new Set(raw.split(",").map((s) => s.trim()).filter((s) => /^[\w-]{1,64}$/.test(s)))].slice(0, 100);
  const posts = await getPostsByIds(ids, await getVisitorId());
  return Response.json({ posts });
}
