import type { Metadata } from "next";
import { locales, routing } from "@/i18n/routing";
import { SITE_NAME, SITE_URL } from "./config";
import { stripHtml } from "./utils";

/** Absolute URL of a localized path ("/news" → https://site/en/news). */
export const localeUrl = (locale: string, path = "") => `${SITE_URL}/${locale}${path === "/" ? "" : path}`;

/** Guaranteed, non-empty SEO fields for an article, including legacy posts. */
export function articleMetadataFields(post: {
  title: string;
  subtitle?: string | null;
  content: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
}) {
  const articleTitle = post.title.trim();
  const title = post.metaTitle?.trim() || articleTitle || SITE_NAME;
  const description = post.metaDescription?.trim()
    || post.subtitle?.trim()
    || stripHtml(post.content).slice(0, 155).trim()
    || `Read ${articleTitle || "this article"} on ${SITE_NAME}.`;

  return { title, description };
}

/**
 * Metadata for a page that exists in every language at the same path:
 * title, description, canonical, hreflang (+ x-default) and OpenGraph.
 * `query` is appended to the canonical (e.g. "?page=2") so paginated pages aren't folded into page 1.
 */
export function pageMetadata(o: {
  locale: string; path: string; title: string; description: string; absoluteTitle?: boolean; image?: string | null; query?: string; noindex?: boolean;
}): Metadata {
  const q = o.query ?? "";
  const url = `/${o.locale}${o.path === "/" ? "" : o.path}${q}`;
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, `/${l}${o.path === "/" ? "" : o.path}${q}`]));
  languages["x-default"] = `/${routing.defaultLocale}${o.path === "/" ? "" : o.path}${q}`;
  return {
    title: o.absoluteTitle ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: { canonical: url, languages },
    openGraph: {
      type: "website", url, siteName: SITE_NAME, title: o.title, description: o.description, locale: o.locale,
      images: o.image ? [{ url: o.image }] : [{ url: "/logo.png", width: 512, height: 512 }],
    },
    twitter: { card: o.image ? "summary_large_image" : "summary", title: o.title, description: o.description },
    ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Reads ?page= safely. */
export const pageParam = (v: string | string[] | undefined) => Math.max(1, Math.floor(Number(Array.isArray(v) ? v[0] : v) || 1));
