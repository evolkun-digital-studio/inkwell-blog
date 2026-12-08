import type { MetadataRoute } from "next";
import { BLOG_TYPES, NEWS_TYPES, getAllPublishedForSitemap, getCategoriesForSitemap, getPagesForSitemap } from "@/lib/queries";
import { SITE_URL } from "@/lib/config";
import { locales } from "@/i18n/routing";

export const dynamic = "force-dynamic";

type Entry = MetadataRoute.Sitemap[number];

/** Same path in every language, linked with hreflang. */
function everyLocale(path: string, extra: Partial<Entry> = {}): Entry[] {
  const languages = Object.fromEntries(locales.map((x) => [x, `${SITE_URL}/${x}${path}`]));
  return locales.map((l) => ({ url: `${SITE_URL}/${l}${path}`, alternates: { languages }, ...extra }));
}

/** Newest updatedAt of the given posts, or undefined when there are none. */
function newest(posts: { updatedAt: Date }[]): Date | undefined {
  let latest: Date | undefined;
  for (const p of posts) if (!latest || p.updatedAt > latest) latest = p.updatedAt;
  return latest;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, categories, pages] = await Promise.all([getAllPublishedForSitemap(), getCategoriesForSitemap(), getPagesForSitemap()]);
  const updated = new Map(pages.map((p) => [p.key, p.updatedAt]));

  // Listing pages show the English originals (translated where possible) in every language, so a
  // listing is only worth indexing when at least one original of that kind is live.
  const originals = posts.filter((p) => p.canonical);
  const news = originals.filter((p) => NEWS_TYPES.includes(p.contentType));
  const blog = originals.filter((p) => BLOG_TYPES.includes(p.contentType));
  const withPosts = categories
    .map((c) => ({ ...c, posts: originals.filter((p) => p.categoryId === c.id) }))
    .filter((c) => c.posts.length > 0);

  const sections: Entry[] = [
    ...everyLocale("", { changeFrequency: "daily", priority: 1, lastModified: newest(originals) }),
    ...(news.length ? everyLocale("/news", { changeFrequency: "hourly", priority: 0.9, lastModified: newest(news) }) : []),
    ...(blog.length ? everyLocale("/blog", { changeFrequency: "daily", priority: 0.9, lastModified: newest(blog) }) : []),
    ...(withPosts.length ? everyLocale("/categories", { changeFrequency: "weekly", priority: 0.6 }) : []),
    ...everyLocale("/about", { changeFrequency: "monthly", priority: 0.5, lastModified: updated.get("about") }),
    ...everyLocale("/contact", { changeFrequency: "yearly", priority: 0.4, lastModified: updated.get("contact-info") }),
    ...everyLocale("/privacy-policy", { changeFrequency: "yearly", priority: 0.2, lastModified: updated.get("privacy-policy") }),
    ...everyLocale("/disclaimer", { changeFrequency: "yearly", priority: 0.2, lastModified: updated.get("disclaimer") }),
    ...withPosts.flatMap((c) => everyLocale(`/category/${c.slug}`, {
      changeFrequency: "daily", priority: 0.7,
      lastModified: [c.updatedAt, newest(c.posts)].filter((d): d is Date => !!d).sort((x, y) => +y - +x)[0],
    })),
  ];

  const articles: Entry[] = posts.map((p) => {
    const siblings = p.group ? posts.filter((x) => x.group === p.group) : [p];
    return {
      url: `${SITE_URL}/${p.locale}/blog/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly", priority: 0.8,
      alternates: { languages: Object.fromEntries(siblings.map((s) => [s.locale, `${SITE_URL}/${s.locale}/blog/${s.slug}`])) },
    };
  });
  return [...sections, ...articles];
}
