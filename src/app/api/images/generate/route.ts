import { guard, requireStaff } from "@/lib/auth";
import { z } from "zod";
import { generateImages, hasImageKey } from "@/lib/images";
import { saveImage } from "@/lib/storage";
import { completeText } from "@/lib/ai/provider";
import { bad, json, logAI, rateLimited } from "@/lib/api";
import { getDb, newId } from "@/db";

const Body = z.object({
  prompt: z.string().min(3).max(1500), style: z.string().max(20), aspect: z.enum(["16:9", "1:1", "4:5"]),
  n: z.number().int().min(1).max(4).default(4), language: z.enum(["en", "nl", "fr"]),
});

export const POST = guard(async (req: Request) => {
  await requireStaff();
  if (rateLimited(req, 10)) return bad("Too many image requests — wait a minute.", 429);
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad("Describe the image first.");
  const b = parsed.data;
  await logAI("image-generate");

  const alt = await completeText({
    system: `Write concise, descriptive image alt text (max 120 characters) in ${b.language === "nl" ? "Dutch" : b.language === "fr" ? "French" : "English"}. Return only the alt text.`,
    prompt: `Image prompt: ${b.prompt}`, maxTokens: 100, demoKind: "alt", demoArgs: { prompt: b.prompt },
  }).catch(() => b.prompt.slice(0, 120));

  if (!hasImageKey()) {
    const [w, h] = b.aspect === "1:1" ? [1024, 1024] : b.aspect === "4:5" ? [1024, 1280] : [1536, 1024];
    const images = Array.from({ length: b.n }, (_, i) => `/api/images/placeholder?seed=${encodeURIComponent(b.prompt + b.style + i)}&w=${w}&h=${h}`);
    return json({ images, alt, demo: true });
  }
  try {
    const bufs = await generateImages(b.prompt, b.style, b.aspect, b.n);
    const urls = await Promise.all(bufs.map((buf) => saveImage(buf, "png", "image/png")));
    const db = await getDb();
    for (const url of urls) await db.mediaAssets.insertOne({ _id: newId(), url, source: "ai", alt, attribution: "AI generated", createdAt: new Date() });
    return json({ images: urls, alt, demo: false });
  } catch (e) {
    return bad(`Image generation failed: ${(e as Error).message}`, 502);
  }
});
