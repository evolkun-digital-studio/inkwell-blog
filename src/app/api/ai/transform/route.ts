import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { completeText, LANG_NAME } from "@/lib/ai/provider";
import { TRANSFORM_INSTRUCTIONS, writerSystem } from "@/lib/ai/prompts";
import { bad, json, logAI, rateLimited } from "@/lib/api";

const Body = z.object({
  action: z.enum(["rewrite", "expand", "shorten", "grammar", "tone", "translate", "seo"]),
  text: z.string().min(1).max(8000),
  language: z.enum(["en", "nl", "fr", "ar", "pt"]),
  tone: z.string().max(40).optional(),
  target: z.enum(["en", "nl", "fr", "ar", "pt"]).optional(),
  keyword: z.string().max(100).optional(),
});

export const POST = guard(async (req: Request) => {
  await requireStaff();
  if (rateLimited(req)) return bad("Too many requests — wait a minute.", 429);
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Select some text first.");
  const b = parsed.data;
  const instruction = TRANSFORM_INSTRUCTIONS[b.action]
    .replace("{tone}", b.tone ?? "friendly")
    .replace("{target}", LANG_NAME[b.target ?? "en"])
    .replace("{keyword}", b.keyword ?? "");
  const outLang = b.action === "translate" ? b.target ?? "en" : b.language;
  await logAI(`transform-${b.action}`);
  const text = await completeText({
    system: writerSystem(outLang) + "\nReturn only the resulting text, as plain text paragraphs (no Markdown headings, no quotes around it).",
    prompt: `${instruction}\n\nText:\n${b.text}`,
    maxTokens: 2500,
    demoKind: "transform",
    demoArgs: { action: b.action, text: b.text, language: b.language, target: b.target ?? "" },
  });
  return json({ text });
});
