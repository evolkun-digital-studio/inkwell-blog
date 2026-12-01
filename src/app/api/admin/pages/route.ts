import { z } from "zod";
import { getDb } from "@/db";
import { guard, logActivity, requireStaff } from "@/lib/auth";
import { safeMapEmbed } from "@/lib/map-embed";
import { sanitizeRichHtml } from "@/lib/sanitize-html";

const L = (max: number) => z.object({ en: z.string().max(max), nl: z.string().max(max), fr: z.string().max(max) });
const Value = z.object({ title: z.string().trim().max(80), text: z.string().trim().max(300) });

const Body = z.object({
  key: z.enum(["about", "privacy-policy", "disclaimer", "contact-info"]),
  title: L(160),
  intro: L(400),
  content: L(200_000),
  metaTitle: L(70),
  metaDescription: L(170),
  values: z.object({ en: z.array(Value).max(8), nl: z.array(Value).max(8), fr: z.array(Value).max(8) }).optional(),
  email: z.string().trim().max(200).email().or(z.literal("")).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  mapEmbedUrl: z.string().trim().max(2000).nullable().optional(),
});

/** Save an editable page. "Last updated" is set automatically. */
export const PATCH = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path.join(".") ?? "");
    return Response.json({ error: `Check the field “${field}”.` }, { status: 400 });
  }
  const b = parsed.data;
  const content = Object.fromEntries(Object.entries(b.content).map(([locale, html]) => [locale, sanitizeRichHtml(html)])) as typeof b.content;
  if (b.mapEmbedUrl && !safeMapEmbed(b.mapEmbedUrl)) {
    return Response.json({ error: "The map must be an https embed link from Google Maps, OpenStreetMap or Apple Maps." }, { status: 400 });
  }
  if (!b.title.en && !b.title.nl && !b.title.fr) return Response.json({ error: "Give the page a title in at least one language." }, { status: 400 });
  const db = await getDb();
  const updatedAt = new Date();
  await db.pages.updateOne({ _id: b.key }, { $set: {
    title: b.title, intro: b.intro, content, metaTitle: b.metaTitle, metaDescription: b.metaDescription,
    ...(b.values ? { values: b.values } : {}),
    email: b.email || null, phone: b.phone || null, address: b.address || null, mapEmbedUrl: b.mapEmbedUrl ? safeMapEmbed(b.mapEmbedUrl) : null,
    updatedAt, updatedBy: user.id,
  } }, { upsert: true });
  await logActivity(user.id, "updated page", b.key, b.title.en || b.key);
  return Response.json({ ok: true, updatedAt: updatedAt.toISOString() });
});
