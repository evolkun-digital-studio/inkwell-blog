import sanitizeHtml from "sanitize-html";

const COLOR = /^#[0-9a-f]{3,8}$/i;

/**
 * The HTML vocabulary emitted by `components/editor/extensions.ts`.
 * Keep this list synchronized with editor features; expanding it is a security decision.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr", "h2", "h3", "h4", "blockquote", "pre", "code",
    "strong", "em", "u", "s", "sub", "sup", "mark", "span", "a",
    "ul", "ol", "li", "div", "label", "input",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td",
    "figure", "img", "figcaption", "iframe",
  ],
  allowedAttributes: {
    "*": [{ name: "dir", values: ["ltr", "rtl", "auto"] }],
    a: ["href", { name: "target", values: ["_blank", "_self"] }, "rel", "title"],
    p: ["style"],
    h2: ["style"],
    h3: ["style"],
    h4: ["style"],
    span: ["style"],
    mark: ["style"],
    ul: [{ name: "data-type", values: ["taskList"] }],
    li: [
      { name: "data-type", values: ["taskItem"] },
      { name: "data-checked", values: ["true", "false"] },
    ],
    input: [{ name: "type", values: ["checkbox"] }, "checked", "disabled"],
    div: [{ name: "data-youtube-video", values: [""] }],
    table: ["class"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
    ol: ["start"],
    img: ["src", "alt", "title", { name: "loading", values: ["lazy", "eager"] }, "width", "height"],
    iframe: [
      "src", "class", "title", "width", "height", "allow", "allowfullscreen", "frameborder",
      { name: "loading", values: ["lazy", "eager"] },
      { name: "referrerpolicy", values: ["no-referrer", "strict-origin-when-cross-origin"] },
    ],
  },
  allowedClasses: {
    table: ["article-table"],
    iframe: ["video-embed"],
  },
  allowedStyles: {
    "*": {
      "text-align": [/^(?:left|center|right|justify)$/],
      color: [COLOR],
      "background-color": [COLOR],
      "font-size": [/^(?:15|23|30)px$/],
    },
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: {
    a: ["http", "https", "mailto"],
    img: ["http", "https"],
    iframe: ["https"],
  },
  allowedSchemesAppliedToAttributes: ["href", "src"],
  allowProtocolRelative: false,
  allowedIframeHostnames: ["www.youtube-nocookie.com", "www.youtube.com", "youtube.com"],
  allowIframeRelativeUrls: false,
  disallowedTagsMode: "discard",
  nonTextTags: ["script", "style", "textarea", "option", "noscript"],
  nestingLimit: 50,
  enforceHtmlBoundary: true,
  transformTags: {
    a: (tagName, attribs) => {
      if (attribs.target === "_blank") attribs.rel = "noopener noreferrer";
      else delete attribs.rel;
      return { tagName, attribs };
    },
  },
  exclusiveFilter: (frame) => {
    if (frame.tag === "iframe" || frame.tag === "img") {
      return !frame.attribs.src;
    }
    if (frame.tag === "input") {
      return frame.attribs.type !== "checkbox";
    }
    return false;
  },
};

/** Deterministically sanitizes a rich HTML fragment at persistence and render boundaries. */
export function sanitizeRichHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}
