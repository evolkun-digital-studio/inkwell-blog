import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { streamText, textStreamResponse } from "@/lib/ai/provider";
import { articlePrompt, outlinePrompt, writerSystem } from "@/lib/ai/prompts";
import { bad, logAI, rateLimited } from "@/lib/api";

const Body = z.object({
  mode: z.enum(["article", "outline"]),
  topic: z.string().min(2).max(300),
  keyword: z.string().max(100).optional(),
  tone: z.string().max(40).optional(),
  length: z.string().max(10).optional(),
  audience: z.string().max(120).optional(),
  outline: z.string().max(3000).optional(),
  language: z.enum(["en", "nl", "fr"]),
});

export const POST = guard(async (req: Request) => {
  await requireStaff();
  if (rateLimited(req)) return bad("Too many requests — wait a minute.", 429);
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Please enter a topic.");
  const b = parsed.data;
  await logAI(`generate-${b.mode}`);
  const gen = streamText({
    system: writerSystem(b.language),
    prompt: b.mode === "outline" ? outlinePrompt(b) : articlePrompt(b),
    maxTokens: b.mode === "outline" ? 600 : 6000,
    demoKind: b.mode,
    demoArgs: { topic: b.topic, keyword: b.keyword ?? "", language: b.language, outline: b.outline ?? "" },
  });
  return textStreamResponse(gen);
});
