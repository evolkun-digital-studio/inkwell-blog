import { getDb, newId } from "@/db";
import { clientIp, hit } from "@/lib/api";
import { NEWSLETTER_LIMIT_PER_HOUR, NewsletterSchema } from "@/lib/newsletter";

/**
 * POST /api/newsletter — public sign-up. zod-validated, honeypot, 5 sign-ups per IP per hour.
 * Signing up twice is not an error (and the response never reveals whether an address was already on the list).
 */
export async function POST(req: Request) {
  const parsed = NewsletterSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    return Response.json({ error: "invalid", fields }, { status: 400 });
  }
  const b = parsed.data;
  if (b.website) return Response.json({ ok: true }); // bot: pretend it worked, store nothing
  if (hit(`newsletter:${clientIp(req)}`, NEWSLETTER_LIMIT_PER_HOUR, 3600_000)) return Response.json({ error: "rate" }, { status: 429 });

  const db = await getDb();
  const email = b.email.toLowerCase();
  await db.subscribers.updateOne(
    { email },
    { $setOnInsert: { _id: newId(), email, locale: b.locale, consent: true, source: "site", createdAt: new Date() } },
    { upsert: true },
  );
  return Response.json({ ok: true });
}
