import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { completeJSON, LANG_NAME } from "@/lib/ai/provider";
import { writerSystem } from "@/lib/ai/prompts";
import { bad, json, logAI, rateLimited } from "@/lib/api";
import { sanitizeRichHtml } from "@/lib/sanitize-html";

const Body = z.object({
  title: z.string().max(300), subtitle: z.string().max(500).optional(), content: z.string().max(150000),
  source: z.enum(["en", "nl", "fr", "ar", "pt"]), target: z.enum(["en", "nl", "fr", "ar", "pt"]),
});

export const POST = guard(async (req: Request) => {
  await requireStaff();
  const limited = await rateLimited(req); if (limited) return limited;
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Invalid request");
  const b = parsed.data;
  await logAI(`translate-${b.target}`);
  try {
    const out = await completeJSON<{ title: string; subtitle: string; content: string }>({
      system: writerSystem(b.target),
      prompt: `Translate this article from ${LANG_NAME[b.source]} into ${LANG_NAME[b.target]}. Localize idioms, examples and units so it reads as if written by a native speaker. Keep ALL HTML tags and attributes exactly as they are (including <img> src values); translate only human-readable text.
Return JSON: {"title": string, "subtitle": string, "content": string (the translated HTML)}.

Title: ${b.title}
Subtitle: ${b.subtitle ?? ""}
HTML:
${b.content}`,
      maxTokens: 12000,
      demoKind: "translate-article",
      demoArgs: { title: b.title, subtitle: b.subtitle ?? "", content: b.content, target: b.target },
    });
    return json({ ...out, content: sanitizeRichHtml(out.content) });
  } catch {
    return bad("Translation failed. Try again.", 502);
  }
});
