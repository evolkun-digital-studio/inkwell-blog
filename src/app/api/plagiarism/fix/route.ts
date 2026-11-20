import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { completeJSON } from "@/lib/ai/provider";
import { writerSystem } from "@/lib/ai/prompts";
import { bad, json, logAI } from "@/lib/api";

const Body = z.object({ sentences: z.array(z.string().max(2000)).min(1).max(60), language: z.enum(["en", "nl", "fr"]), context: z.string().max(4000).optional() });

/** Rewrites ONLY the flagged sentences so they're original while keeping meaning, tone and language. */
export const POST = guard(async (req: Request) => {
  await requireStaff();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Nothing to rewrite.");
  const b = parsed.data;
  await logAI("plagiarism-fix");
  try {
    const out = await completeJSON<{ original: string; rewritten: string }[]>({
      system: writerSystem(b.language),
      prompt: `These sentences were flagged as matching existing published content. Rewrite each one so it is fully original: new sentence structure and wording, same meaning and facts, natural human tone, same language. Do not just swap synonyms.
${b.context ? `Article context (for tone only):\n${b.context}\n` : ""}
Return a JSON array of {"original": string, "rewritten": string} in the same order.

Sentences:
${b.sentences.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
      maxTokens: 4000,
      demoKind: "rewrite-sentences",
      demoArgs: { sentences: JSON.stringify(b.sentences), language: b.language },
    });
    return json({ rewrites: out.map((r, i) => ({ original: b.sentences[i] ?? r.original, rewritten: r.rewritten })) });
  } catch {
    return bad("Rewrite failed. Try again.", 502);
  }
});
