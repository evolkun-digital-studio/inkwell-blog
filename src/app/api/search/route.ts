import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getFeed } from "@/lib/queries";
import { clientIp, hit } from "@/lib/api";

/** GET /api/search?q=…&locale=en — quick results for the ⌘K command palette. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  const locale = sp.get("locale") ?? routing.defaultLocale;
  if (!q || !hasLocale(routing.locales, locale)) return Response.json({ results: [] });
  if (hit(`search:${clientIp(req)}`, 120)) return Response.json({ results: [] }, { status: 429 });
  const { posts } = await getFeed(locale, "foryou", { q, limit: 8 });
  return Response.json({
    results: posts.map((p) => ({ id: p.id, title: p.title, slug: p.slug, coverImage: p.coverImage, authorName: p.authorName, authorUsername: p.authorUsername, readingTime: p.readingTime })),
  });
}
