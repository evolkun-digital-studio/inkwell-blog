import { LANG_NAME } from "./provider";

const WORDS: Record<string, string> = { "500": "about 500", "1000": "about 1,000", "1500": "about 1,500", "2500": "about 2,500" };

export const writerSystem = (language: string) =>
  `You are an expert editorial writer for a modern blogging platform. Write natively in ${LANG_NAME[language] ?? "English"} — do not write in English and translate; think and write like a native ${LANG_NAME[language] ?? "English"} author for that market.
Rules:
- 100% original wording. Never copy sentences from existing articles, never reproduce song lyrics, poems or copyrighted text.
- Vary sentence length, use concrete examples and specific details, avoid clichés and filler ("in today's fast-paced world", "delve", "unlock").
- Output clean Markdown only: one "# " title line first, then "## " section headings, short paragraphs, occasional "> " pull quote, lists only where useful.
- No preamble, no notes to the user.`;

export function articlePrompt(a: { topic: string; keyword?: string; tone?: string; length?: string; audience?: string; outline?: string }) {
  return [
    `Write a complete blog article.`,
    `Topic: ${a.topic}`,
    a.keyword ? `Primary SEO keyword: "${a.keyword}" — use it naturally in the title, the first paragraph, one subheading and the conclusion. No keyword stuffing.` : "",
    `Tone: ${a.tone ?? "professional"}`,
    `Length: ${WORDS[a.length ?? "1000"] ?? "about 1,000"} words`,
    a.audience ? `Audience: ${a.audience}` : "",
    a.outline ? `Follow this outline exactly (use each line as a "## " section):\n${a.outline}` : "",
  ].filter(Boolean).join("\n");
}

export function outlinePrompt(a: { topic: string; keyword?: string; audience?: string }) {
  return `Create a blog post outline for the topic "${a.topic}"${a.keyword ? ` targeting the keyword "${a.keyword}"` : ""}${a.audience ? ` for ${a.audience}` : ""}.
Return 5–7 section headings only, one per line, each starting with "- ". No title, no explanations.`;
}

export const TRANSFORM_INSTRUCTIONS: Record<string, string> = {
  rewrite: "Rewrite the text with fresh, original wording while keeping the meaning.",
  expand: "Expand the text with more detail, an example and smoother flow (about twice as long).",
  shorten: "Shorten the text to roughly half its length, keeping the key points.",
  grammar: "Fix grammar, spelling and punctuation. Change nothing else.",
  tone: "Rewrite the text in a {tone} tone.",
  translate: "Translate the text into {target}. Keep formatting and meaning; make it read naturally for native speakers.",
  seo: "Rewrite the text to be more SEO-friendly: clearer, scannable, naturally including the keyword \"{keyword}\" if provided, without stuffing.",
};
