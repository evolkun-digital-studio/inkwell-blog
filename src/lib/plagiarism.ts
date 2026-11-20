import "server-only";
import { getDb } from "@/db";
import { stripHtml } from "./utils";

export type PlagMatch = { sentence: string; source: string; url?: string; similarity: number; internal?: boolean };
export type PlagResult = { score: number; matches: PlagMatch[]; provider: string; words: number };

const SHINGLE = 6;

export function splitSentences(text: string) {
  return text.split(/(?<=[.!?…][)"”»]?)\s+(?=[\p{Lu}"“«(¿¡])/u).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 5);
}

/** Splits HTML into block-level text first so a sentence never spans two paragraphs. */
export function sentencesFromHtml(html: string) {
  const blocks = html.split(/<\/(?:p|h[1-6]|li|blockquote|pre|figcaption)>/i).map(stripHtml).filter(Boolean);
  return blocks.flatMap(splitSentences);
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

function shingles(words: string[]) {
  const out = new Set<string>();
  for (let i = 0; i + SHINGLE <= words.length; i++) out.add(words.slice(i, i + SHINGLE).join(" "));
  return out;
}

/** Built-in check: compares every sentence against articles already on this site (word 6-gram overlap). */
async function internalCheck(sentences: string[], excludePostId?: string): Promise<PlagMatch[]> {
  const db = await getDb();
  const posts = await db.posts.find(
    { status: "published", deletedAt: null, ...(excludePostId ? { _id: { $ne: excludePostId } } : {}) },
    { projection: { title: 1, content: 1, slug: 1, locale: 1, authorId: 1 } },
  ).toArray();
  const authors = new Map((await db.users.find({ _id: { $in: [...new Set(posts.map((p) => p.authorId))] } }, { projection: { username: 1 } }).toArray()).map((u) => [u._id, u.username]));
  const rows = posts.map((p) => ({ title: p.title, content: p.content, slug: p.slug, locale: p.locale, username: authors.get(p.authorId) ?? "" }));

  const corpus = rows.map((r) => ({ ...r, sh: shingles(norm(stripHtml(r.content))) }));
  const matches: PlagMatch[] = [];
  for (const sentence of sentences) {
    const sh = shingles(norm(sentence));
    if (!sh.size) continue;
    let best: { sim: number; r?: (typeof corpus)[number] } = { sim: 0 };
    for (const r of corpus) {
      let hit = 0;
      sh.forEach((x) => r.sh.has(x) && hit++);
      const sim = hit / sh.size;
      if (sim > best.sim) best = { sim, r };
    }
    if (best.r && best.sim >= 0.35) {
      matches.push({ sentence, source: best.r.title, url: `/${best.r.locale}/@${best.r.username}/${best.r.slug}`, similarity: Math.round(best.sim * 100), internal: true });
    }
  }
  return matches;
}

/**
 * Web plagiarism scan with OpenAI (Responses API + web_search tool). Enabled when OPENAI_API_KEY is set.
 * The most distinctive sentences (longest, up to OPENAI_PLAGIARISM_SAMPLE) are searched online for verbatim or
 * near-verbatim matches. It's a search-based check, not a dedicated plagiarism index.
 */
async function openaiWebCheck(sentences: string[]): Promise<{ matches: PlagMatch[]; checked: number } | null> {
  if (!process.env.OPENAI_API_KEY || !sentences.length) return null;
  const sampleSize = Number(process.env.OPENAI_PLAGIARISM_SAMPLE ?? 12);
  const sample = [...new Set(sentences)].filter((x) => x.split(/\s+/).length >= 10)
    .sort((a, b) => b.length - a.length).slice(0, sampleSize);
  if (!sample.length) return { matches: [], checked: 0 };

  const OpenAI = (await import("openai")).default;
  const client = new OpenAI();
  const res = await client.responses.create({
    model: process.env.OPENAI_PLAGIARISM_MODEL ?? "gpt-4.1-mini",
    tools: [{ type: "web_search" }],
    input: `You are a plagiarism checker. For each numbered sentence, search the web for pages that contain the same sentence verbatim or nearly verbatim (same wording with only minor changes).
Ignore common idioms and generic phrases. Only report a match if you actually found a page containing that wording.
Return ONLY JSON: {"matches":[{"i":<sentence number>,"url":"<page url>","title":"<page title>","similarity":<0-100>}]} — use {"matches":[]} if nothing is found.

${sample.map((x, i) => `${i + 1}. ${x}`).join("\n")}`,
  });
  const raw = res.output_text ?? "";
  try {
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as { matches?: { i: number; url?: string; title?: string; similarity?: number }[] };
    const matches = (json.matches ?? [])
      .filter((m) => sample[m.i - 1] && (m.similarity ?? 100) >= 60)
      .map((m) => ({ sentence: sample[m.i - 1], source: m.title || m.url || "Web page", url: m.url, similarity: Math.round(m.similarity ?? 90) }));
    return { matches, checked: sample.length };
  } catch {
    return { matches: [], checked: sample.length };
  }
}

export async function checkPlagiarism(html: string, language: string, excludePostId?: string): Promise<PlagResult> {
  const text = stripHtml(html);
  const words = text ? text.split(" ").length : 0;
  const sentences = sentencesFromHtml(html);
  const internal = await internalCheck(sentences, excludePostId);

  const web = words >= 30 ? await openaiWebCheck(sentences) : null;

  const all = [...internal];
  for (const m of web?.matches ?? []) if (!all.some((x) => x.sentence === m.sentence)) all.push(m);

  const flaggedWords = all.reduce((n, m) => n + m.sentence.split(/\s+/).length, 0);
  const score = words ? Math.max(0, Math.round(100 - (flaggedWords / words) * 100)) : 100;
  void language;
  return {
    score, matches: all, words,
    provider: web ? `OpenAI web search (${web.checked} sentences) + site check` : "site check (add OPENAI_API_KEY for web search)",
  };
}
