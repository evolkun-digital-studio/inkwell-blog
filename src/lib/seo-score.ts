import { stripHtml } from "./utils";

export type SeoInput = {
  title: string; subtitle?: string | null; metaTitle?: string | null; metaDescription?: string | null; slug?: string | null;
  focusKeyword?: string | null; content: string; coverImage?: string | null; coverAlt?: string | null;
};
export type SeoCheck = { id: string; label: string; ok: boolean; weight: number; hint: string };

/** Inline <img> tags whose alt attribute is missing or empty. */
export function imagesWithoutAlt(html: string) {
  return (html.match(/<img\b[^>]*>/gi) ?? []).filter((tag) => !/\salt\s*=\s*"[^"]*\S[^"]*"/i.test(tag)).length;
}

/** Simple on-page SEO score (0–100) shared by the editor sidebar and Studio → SEO. */
export function seoChecks(p: SeoInput): SeoCheck[] {
  const text = stripHtml(p.content);
  const words = text ? text.split(" ").length : 0;
  const title = (p.metaTitle || p.title || "").trim();
  const desc = (p.metaDescription || p.subtitle || "").trim();
  const kw = (p.focusKeyword || "").trim().toLowerCase();
  const firstPara = stripHtml((p.content.match(/<p[^>]*>[\s\S]*?<\/p>/) ?? [""])[0]).toLowerCase();
  const h2 = (p.content.match(/<h2[\s>]/g) ?? []).length;
  const imgsNoAlt = imagesWithoutAlt(p.content);
  const links = (p.content.match(/<a\s[^>]*href=/g) ?? []).length;
  const slugKw = kw.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");
  return [
    { id: "title", label: "Title is 30–65 characters", ok: title.length >= 30 && title.length <= 65, weight: 10, hint: `Currently ${title.length} characters.` },
    { id: "desc", label: "Meta description is 120–160 characters", ok: desc.length >= 120 && desc.length <= 160, weight: 15, hint: `Currently ${desc.length}. Uses the summary if empty.` },
    { id: "kw", label: "Focus keyword is set", ok: !!kw, weight: 5, hint: "Add the main search phrase in the SEO tab." },
    { id: "kwTitle", label: "Keyword appears in the title", ok: !!kw && title.toLowerCase().includes(kw), weight: 10, hint: "Put the keyword near the start of the title." },
    { id: "kwIntro", label: "Keyword appears in the first paragraph", ok: !!kw && firstPara.includes(kw), weight: 10, hint: "Mention it in the opening lines." },
    { id: "kwSlug", label: "Keyword appears in the URL", ok: !!kw && !!p.slug && p.slug.includes(slugKw), weight: 5, hint: "Edit the article link." },
    { id: "kwDesc", label: "Keyword appears in the meta description", ok: !!kw && desc.toLowerCase().includes(kw), weight: 5, hint: "Use it once, naturally." },
    { id: "length", label: "At least 300 words", ok: words >= 300, weight: 10, hint: `Currently ${words} words.` },
    { id: "headings", label: "Uses 2+ section headings (H2)", ok: h2 >= 2, weight: 10, hint: `Currently ${h2}.` },
    { id: "cover", label: "Cover image with alt text", ok: !!p.coverImage && !!p.coverAlt, weight: 10, hint: "Add alt text in Image details." },
    { id: "imgAlt", label: "All inline images have alt text", ok: imgsNoAlt === 0, weight: 5, hint: `${imgsNoAlt} image(s) missing alt.` },
    { id: "links", label: "Contains at least one link", ok: links > 0, weight: 5, hint: "Link to a related article or source." },
  ];
}

export const seoScore = (p: SeoInput) => seoChecks(p).reduce((n, c) => n + (c.ok ? c.weight : 0), 0);
