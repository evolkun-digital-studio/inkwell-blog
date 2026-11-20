import { z } from "zod";
import { guard, requireStaff } from "@/lib/auth";
import { completeText, LANG_NAME } from "@/lib/ai/provider";
import { bad, json, logAI, rateLimited } from "@/lib/api";

const Body = z.object({
  title: z.string().max(300).default(""),
  summary: z.string().max(600).optional().default(""),
  imageUrl: z.string().max(2000).optional(),
  description: z.string().max(1500).optional().default(""), // image prompt or stock-photo description
  language: z.enum(["en", "nl", "fr"]).default("en"),
});

/** POST /api/ai/alt — suggests concise alt text for an article's cover image (staff only). */
export const POST = guard(async (req: Request) => {
  await requireStaff();
  if (rateLimited(req)) return bad("Too many requests — wait a minute.", 429);
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad("Invalid request");
  const b = parsed.data;
  if (!b.title.trim() && !b.description.trim()) return bad("Add a title or an image description first.");
  await logAI("alt");
  const file = b.imageUrl ? decodeURIComponent(b.imageUrl.split("?")[0].split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ") : "";
  try {
    const alt = await completeText({
      system: `You write image alt text in ${LANG_NAME[b.language]}. Describe what the image most likely shows, concretely, in one sentence of at most 125 characters. `
        + `Do not start with "Image of" or "Picture of". No quotes, no hashtags. Return only the alt text.`,
      prompt: [`Article title: ${b.title || "(none)"}`, b.summary && `Article summary: ${b.summary}`, b.description && `Image description / prompt: ${b.description}`, file && `File name: ${file}`]
        .filter(Boolean).join("\n"),
      maxTokens: 120,
      demoKind: "alt",
      demoArgs: { prompt: b.description.trim() || (b.title ? `Cover illustration for “${b.title}”` : "Cover illustration") },
    });
    return json({ alt: alt.replace(/^["'“]+|["'”]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 150) });
  } catch {
    return bad("The AI couldn't write alt text right now. Try again.", 502);
  }
});
