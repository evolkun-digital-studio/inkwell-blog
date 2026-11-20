import { slugify, stripHtml } from "./utils";

export type TocItem = { id: string; text: string; level: 2 | 3 };

/** Gives every H2/H3 a stable id (for anchors) and returns the table of contents. */
export function withHeadingIds(html: string): { html: string; toc: TocItem[] } {
  const used = new Set<string>();
  const toc: TocItem[] = [];
  const out = html.replace(/<(h[23])(\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (match, tag: string, attrs = "", inner: string) => {
    const text = stripHtml(inner);
    if (!text) return match;
    let id = /\sid="([^"]+)"/.exec(attrs)?.[1];
    if (!id) {
      const base = slugify(text);
      id = base;
      for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
      attrs = `${attrs} id="${id}"`;
    }
    used.add(id);
    toc.push({ id, text, level: tag.toLowerCase() === "h2" ? 2 : 3 });
    return `<${tag}${attrs}>${inner}</${tag}>`;
  });
  return { html: out, toc };
}

export type OutlineItem = { id: string; title: string; text: string };
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);

/**
 * "In this story": the story's H2 sections, each with the first sentence-ish of the paragraph that follows it.
 * Ids match `withHeadingIds`, so the items can link to the headings on the article page.
 */
export function storyOutline(html: string, max = 4): OutlineItem[] {
  const { html: withIds, toc } = withHeadingIds(html);
  return toc.filter((t) => t.level === 2).slice(0, max).map((t) => {
    const at = withIds.indexOf(`id="${t.id}"`);
    const rest = at < 0 ? "" : withIds.slice(withIds.indexOf("</h2>", at) + 5);
    const stop = rest.search(/<h2[\s>]/i);
    const p = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(stop >= 0 ? rest.slice(0, stop) : rest);
    return { id: t.id, title: t.text, text: p ? clip(stripHtml(p[1]).trim(), 120) : "" };
  });
}

/** True when the story embeds a video (YouTube node or iframe). */
export const hasVideo = (html: string) => /data-youtube-video|youtube(?:-nocookie)?\.com\/embed\/|<video[\s>]/i.test(html);
