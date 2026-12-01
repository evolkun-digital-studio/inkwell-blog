import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { demoComplete, demoStream } from "./demo";

/**
 * One provider abstraction for all AI text features.
 * AI_PROVIDER=anthropic | openai (optional). If unset, uses whichever key is present.
 * With no keys, a demo provider returns placeholder text so the UI still works.
 */
export type ProviderName = "anthropic" | "openai" | "demo";

export function activeProvider(): ProviderName {
  const pref = process.env.AI_PROVIDER as ProviderName | undefined;
  if (pref === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (pref === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  return "demo";
}

const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5";
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

export type AIRequest = { system: string; prompt: string; maxTokens?: number; json?: boolean; demoKind?: string; demoArgs?: Record<string, string> };

export async function* streamText(req: AIRequest): AsyncGenerator<string> {
  const provider = activeProvider();
  const maxTokens = req.maxTokens ?? 4096;

  if (provider === "anthropic") {
    const client = new Anthropic();
    const stream = client.messages.stream({
      model: ANTHROPIC_MODEL, max_tokens: maxTokens, system: req.system,
      messages: [{ role: "user", content: req.prompt }],
    });
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") yield ev.delta.text;
    }
    return;
  }

  if (provider === "openai") {
    const client = new OpenAI();
    const stream = await client.chat.completions.create({
      model: OPENAI_MODEL, max_tokens: maxTokens, stream: true,
      messages: [{ role: "system", content: req.system }, { role: "user", content: req.prompt }],
    });
    for await (const chunk of stream) {
      const t = chunk.choices[0]?.delta?.content;
      if (t) yield t;
    }
    return;
  }

  yield* demoStream(req.demoKind ?? "article", req.demoArgs ?? {});
}

export async function completeText(req: AIRequest): Promise<string> {
  const provider = activeProvider();
  if (provider === "demo") return demoComplete(req.demoKind ?? "transform", req.demoArgs ?? {});
  let out = "";
  for await (const t of streamText(req)) out += t;
  return out.trim();
}

/** Ask for JSON and parse it robustly (strips ```json fences and surrounding prose). */
export async function completeJSON<T>(req: AIRequest): Promise<T> {
  const raw = await completeText({ ...req, json: true, system: req.system + "\nRespond with valid JSON only. No markdown fences, no commentary." });
  const start = raw.search(/[[{]/);
  const end = Math.max(raw.lastIndexOf("}"), raw.lastIndexOf("]"));
  return JSON.parse(raw.slice(start, end + 1)) as T;
}

/** Turns a ReadableStream of text into a streaming Response for route handlers. */
export function textStreamResponse(gen: AsyncGenerator<string>) {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const { value, done } = await gen.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (e) {
        controller.enqueue(encoder.encode(`\n\n[AI error: ${(e as Error).message}]`));
        controller.close();
      }
    },
    cancel() { gen.return(undefined); },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache", "X-AI-Provider": activeProvider() } });
}

export const LANG_NAME: Record<string, string> = { en: "English", nl: "Dutch (Nederlands)", fr: "French (Français)", ar: "Arabic (العربية)", pt: "Portuguese (Português)" };
