import { guard, requireStaff } from "@/lib/auth";
import { hasStockKeys, searchStock, trackUnsplashDownload } from "@/lib/images";
import { json } from "@/lib/api";
import { getDb, newId } from "@/db";

export const GET = guard(async (req: Request) => {
  await requireStaff();
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").trim() || "nature";
  const results = await searchStock({
    q, source: u.searchParams.get("source") ?? "all", orientation: u.searchParams.get("orientation") ?? "any",
    color: u.searchParams.get("color") || undefined, page: Number(u.searchParams.get("page") ?? 1),
  });
  return json({ results, demo: !hasStockKeys() });
});

/** Called when a stock photo is inserted: fires Unsplash's download tracking and records attribution. */
export const POST = guard(async (req: Request) => {
  await requireStaff();
  const b = (await req.json()) as { url: string; source: string; attribution?: string; alt?: string; downloadLocation?: string };
  if (b.downloadLocation) await trackUnsplashDownload(b.downloadLocation);
  try {
    const db = await getDb();
    await db.mediaAssets.insertOne({ _id: newId(), url: b.url, source: b.source, attribution: b.attribution ?? null, alt: b.alt ?? null, createdAt: new Date() });
  } catch {}
  return json({ ok: true });
});
