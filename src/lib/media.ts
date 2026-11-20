/** Pure helpers for the media library (unit-tested in media.test.ts). */

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const srcVariants = (url: string) => [url, url.replace(/&/g, "&amp;")];

/** Does this <img> tag point at `url`? (Tiptap writes & as &amp; inside attributes.) */
function tagUses(tag: string, url: string) {
  const m = /\ssrc\s*=\s*"([^"]*)"/i.exec(tag);
  return !!m && srcVariants(url).includes(m[1]);
}

/**
 * Sets the alt attribute of every <img> whose src is `url`. Returns the new HTML and how many tags changed.
 * Other images are left untouched.
 */
export function setImageAlt(html: string, url: string, alt: string): { html: string; changed: number } {
  let changed = 0;
  const out = html.replace(/<img\b[^>]*>/gi, (tag) => {
    if (!tagUses(tag, url)) return tag;
    const next = /\salt\s*=\s*"[^"]*"/i.test(tag)
      ? tag.replace(/\salt\s*=\s*"[^"]*"/i, ` alt="${attr(alt)}"`)
      : tag.replace(/^<img\b/i, `<img alt="${attr(alt)}"`);
    if (next !== tag) changed++;
    return next;
  });
  return { html: out, changed };
}

/** Number of <img> tags in `html` that use `url`. */
export const countImageUses = (html: string, url: string) => (html.match(/<img\b[^>]*>/gi) ?? []).filter((t) => tagUses(t, url)).length;
