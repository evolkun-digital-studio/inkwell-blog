/** Wraps the first plain-text occurrence of the top highlight in <mark>. */
export function applyHighlight(html: string, text?: string | null) {
  if (!text) return html;
  const esc = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return html.replace(new RegExp(`(>[^<]*?)(${esc})`), `$1<mark class="hl" data-top-highlight>$2</mark>`);
}
