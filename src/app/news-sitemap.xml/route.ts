import { getRecentForNewsSitemap } from "@/lib/queries";
import { SITE_NAME, SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/**
 * Google News sitemap: every article published in the last 48 hours.
 * https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap
 */
export async function GET() {
  const posts = await getRecentForNewsSitemap(48);
  const body = posts.map((p) => `  <url>
    <loc>${xml(`${SITE_URL}/${p.locale}/@${p.username}/${p.slug}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${xml(SITE_NAME)}</news:name>
        <news:language>${p.locale}</news:language>
      </news:publication>
      <news:publication_date>${p.publishedAt.toISOString()}</news:publication_date>
      <news:title>${xml(p.title)}</news:title>
    </news:news>
  </url>`).join("\n");
  const doc = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${body}
</urlset>
`;
  return new Response(doc, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
