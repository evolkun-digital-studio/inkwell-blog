import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { completeJSON } from "@/lib/ai/provider";
import { writerSystem } from "@/lib/ai/prompts";
import { bad, json, logAI, rateLimited } from "@/lib/api";
import { stripHtml } from "@/lib/utils";

const Body = z.object({ title: z.string().max(300), content: z.string().max(100000), language: z.enum(["en", "nl", "fr", "ar", "pt"]), keyword: z.string().optional() });

type Meta = { titles: string[]; subtitle: string; metaDescription: string; slug: string; tags: string[]; faq: { q: string; a: string }[] };

export const POST = guard(async (req: Request) => {
  await requireStaff();
  if (rateLimited(req)) return bad("Too many requests — wait a minute.", 429);
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Invalid request");
  const b = parsed.data;
  const text = stripHtml(b.content).slice(0, 12000);
  if (!b.title && text.length < 50) return bad("Write a title or some content first.");
  await logAI("meta");
  try {
    const meta = await completeJSON<Meta>({
      system: writerSystem(b.language),
      prompt: `Article title: ${b.title || "(none yet)"}\n${b.keyword ? `Target keyword: ${b.keyword}\n` : ""}Article:\n${text}\n\nReturn JSON with keys:
"titles": 5 compelling, SEO-friendly title ideas (max 70 chars each),
"subtitle": one-sentence subtitle (max 140 chars),
"metaDescription": meta description (140–155 chars, includes the main keyword),
"slug": short URL slug (lowercase ASCII, hyphens, max 60 chars),
"tags": 5 topic tags (1–2 words each),
"faq": 3–5 objects {"q","a"} answering real reader questions (answers 1–3 sentences).
All text in the article's language.`,
      maxTokens: 1500,
      demoKind: "meta",
      demoArgs: { title: b.title, language: b.language },
    });
    return json(meta);
  } catch {
    return bad("The AI returned an unexpected format. Try again.", 502);
  }
});
