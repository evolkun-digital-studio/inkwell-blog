import type { MetadataRoute } from "next";
import { getAllPublishedForSitemap, getCategoriesForSitemap, getPagesForSitemap } from "@/lib/queries";
import { SITE_URL } from "@/lib/config";
import { locales } from "@/i18n/routing";

export const dynamic = "force-dynamic";

type Entry = MetadataRoute.Sitemap[number];

/** Same path in every language, linked with hreflang. */
function everyLocale(path: string, extra: Partial<Entry> = {}): Entry[] {
  const languages = Object.fromEntries(locales.map((x) => [x, `${SITE_URL}/${x}${path}`]));
  return locales.map((l) => ({ url: `${SITE_URL}/${l}${path}`, alternates: { languages }, ...extra }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, categories, pages] = await Promise.all([getAllPublishedForSitemap(), getCategoriesForSitemap(), getPagesForSitemap()]);
  const updated = new Map(pages.map((p) => [p.key, p.updatedAt]));

  const sections: Entry[] = [
    ...everyLocale("", { changeFrequency: "daily", priority: 1 }),
    ...everyLocale("/news", { changeFrequency: "hourly", priority: 0.9 }),
    ...everyLocale("/blog", { changeFrequency: "daily", priority: 0.9 }),
    ...everyLocale("/categories", { changeFrequency: "weekly", priority: 0.6 }),
    ...everyLocale("/about", { changeFrequency: "monthly", priority: 0.5, lastModified: updated.get("about") }),
    ...everyLocale("/contact", { changeFrequency: "yearly", priority: 0.4, lastModified: updated.get("contact-info") }),
    ...everyLocale("/privacy-policy", { changeFrequency: "yearly", priority: 0.2, lastModified: updated.get("privacy-policy") }),
    ...everyLocale("/disclaimer", { changeFrequency: "yearly", priority: 0.2, lastModified: updated.get("disclaimer") }),
    ...categories.flatMap((c) => everyLocale(`/category/${c.slug}`, { changeFrequency: "daily", priority: 0.7, lastModified: c.updatedAt })),
  ];

  const articles: Entry[] = posts.map((p) => {
    const siblings = p.group ? posts.filter((x) => x.group === p.group) : [p];
    return {
      url: `${SITE_URL}/${p.locale}/@${p.username}/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly", priority: 0.8,
      alternates: { languages: Object.fromEntries(siblings.map((s) => [s.locale, `${SITE_URL}/${s.locale}/@${s.username}/${s.slug}`])) },
    };
  });
  return [...sections, ...articles];
}
