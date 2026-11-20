/**
 * schema.org JSON-LD builders. Pure functions (no DB, no Next imports) so they can be unit-tested:
 * see schema.test.ts. Pages render the result with <JsonLd data={…} />.
 */

export type Site = { url: string; name: string; logo: string; description?: string; sameAs?: string[] };
export type Thing = Record<string, unknown>;

export const HEADLINE_MAX = 110;
const RATIOS = [[1, 1], [4, 3], [16, 9]] as const;
const WIDTH = 1200;

const abs = (u: string, base: string) => new URL(u, base.endsWith("/") ? base : base + "/").toString();
const strip = (s: string) => s.replace(/\/+$/, "");
export const orgId = (site: Site) => `${strip(site.url)}/#organization`;
export const websiteId = (site: Site) => `${strip(site.url)}/#website`;

/** Cuts a headline to Google's 110-character limit on a word boundary, with an ellipsis. */
export function truncateHeadline(s: string, max = HEADLINE_MAX) {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.–-]+$/, "") + "…";
}

/**
 * The same picture in 1:1, 4:3 and 16:9 (Google recommends all three for articles).
 * Unsplash, Pexels and Cloudinary crop on their CDN; anything else goes through /api/images/crop.
 */
export function imageVariants(src: string, siteUrl: string): string[] {
  const url = new URL(abs(src, siteUrl));
  const h = (w: number, h: number) => Math.round((WIDTH * h) / w);
  if (url.hostname.endsWith("images.unsplash.com") || url.hostname === "images.pexels.com") {
    return RATIOS.map(([w, r]) => {
      const u = new URL(url);
      u.searchParams.set("fit", "crop"); u.searchParams.set("w", String(WIDTH)); u.searchParams.set("h", String(h(w, r)));
      if (url.hostname.endsWith("unsplash.com")) u.searchParams.set("crop", "entropy");
      else u.searchParams.set("auto", "compress");
      return u.toString();
    });
  }
  if (url.hostname === "res.cloudinary.com" && url.pathname.includes("/upload/")) {
    return RATIOS.map(([w, r]) => url.toString().replace("/upload/", `/upload/c_fill,g_auto,w_${WIDTH},h_${h(w, r)}/`));
  }
  return RATIOS.map(([w, r]) => `${strip(siteUrl)}/api/images/crop?src=${encodeURIComponent(src)}&ar=${w}x${r}`);
}

/** Sitewide publisher. */
export function newsMediaOrganization(site: Site): Thing {
  return {
    "@type": "NewsMediaOrganization",
    "@id": orgId(site),
    name: site.name,
    url: strip(site.url),
    logo: { "@type": "ImageObject", url: abs(site.logo, site.url), width: 512, height: 512 },
    ...(site.description ? { description: site.description } : {}),
    ...(site.sameAs?.length ? { sameAs: site.sameAs } : {}),
  };
}

/** Sitewide WebSite with a sitelinks search box pointing at /{locale}/search?q=. */
export function webSite(site: Site, locale: string): Thing {
  return {
    "@type": "WebSite",
    "@id": websiteId(site),
    name: site.name,
    url: strip(site.url),
    inLanguage: locale,
    publisher: { "@id": orgId(site) },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${strip(site.url)}/${locale}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export type ArticleInput = {
  url: string; headline: string; description: string; image: string | null; datePublished: Date | string | null;
  dateModified: Date | string; authorName: string; authorUrl: string; section?: string | null; keywords?: string[];
  locale: string;
};

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : undefined);

export function newsArticle(site: Site, a: ArticleInput): Thing {
  const images = a.image ? imageVariants(a.image, site.url) : [abs(site.logo, site.url)];
  return {
    "@type": "NewsArticle",
    "@id": `${a.url}#article`,
    mainEntityOfPage: { "@type": "WebPage", "@id": a.url },
    headline: truncateHeadline(a.headline),
    description: a.description,
    image: images,
    datePublished: iso(a.datePublished) ?? iso(a.dateModified),
    dateModified: iso(a.dateModified),
    author: [{ "@type": "Person", name: a.authorName, url: a.authorUrl }],
    publisher: newsMediaOrganization(site),
    ...(a.section ? { articleSection: a.section } : {}),
    ...(a.keywords?.length ? { keywords: a.keywords.join(", ") } : {}),
    inLanguage: a.locale,
    isAccessibleForFree: true,
    speakable: { "@type": "SpeakableSpecification", cssSelector: ["[data-speakable='title']", "[data-speakable='summary']"] },
  };
}

export function breadcrumbList(items: { name: string; url?: string }[]): Thing {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, ...(it.url ? { item: it.url } : {}) })),
  };
}

/** A listing page (/news, /blog, /category/…) with its items. */
export function collectionPage(site: Site, p: { url: string; name: string; description: string; locale: string; items: { url: string; name: string }[] }): Thing {
  return {
    "@type": "CollectionPage",
    "@id": p.url,
    url: p.url,
    name: p.name,
    description: p.description,
    inLanguage: p.locale,
    isPartOf: { "@id": websiteId(site) },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: p.items.length,
      itemListElement: p.items.map((it, i) => ({ "@type": "ListItem", position: i + 1, url: it.url, name: it.name })),
    },
  };
}

export function contactPage(site: Site, p: { url: string; name: string; description: string; locale: string; email?: string | null; phone?: string | null }): Thing {
  const point = p.email || p.phone
    ? { contactPoint: { "@type": "ContactPoint", contactType: "editorial", ...(p.email ? { email: p.email } : {}), ...(p.phone ? { telephone: p.phone } : {}) } }
    : {};
  return {
    "@type": "ContactPage", "@id": p.url, url: p.url, name: p.name, description: p.description, inLanguage: p.locale,
    isPartOf: { "@id": websiteId(site) }, about: { "@id": orgId(site), ...point },
  };
}

export function aboutPage(site: Site, p: { url: string; name: string; description: string; locale: string }): Thing {
  return {
    "@type": "AboutPage", "@id": p.url, url: p.url, name: p.name, description: p.description, inLanguage: p.locale,
    isPartOf: { "@id": websiteId(site) }, about: { "@id": orgId(site) },
  };
}

/** Wraps nodes in one @graph document. */
export const graph = (...nodes: (Thing | null | undefined | false)[]) => ({ "@context": "https://schema.org", "@graph": nodes.filter(Boolean) });

/** Safe to inline in <script type="application/ld+json"> (no "</script>" break-out). */
export const serializeJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
