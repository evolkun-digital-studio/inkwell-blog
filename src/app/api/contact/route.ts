import { getDb, newId } from "@/db";
import { CONTACT_LIMIT_PER_HOUR, ContactSchema } from "@/lib/contact";
import { SITE_NAME } from "@/lib/config";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Optional: forwards the message by email via Resend when RESEND_API_KEY is set. Never blocks the response on failure. */
async function forwardByEmail(m: { name: string; email: string; subject: string; message: string }, fallbackTo: string | null) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL || fallbackTo;
  if (!key || !to) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || `${SITE_NAME} <onboarding@resend.dev>`,
      to: [to],
      reply_to: m.email,
      subject: `[${SITE_NAME}] ${m.subject}: message from ${m.name}`,
      text: `${m.name} <${m.email}>\n\n${m.message}`,
      html: `<p><strong>${esc(m.name)}</strong> &lt;${esc(m.email)}&gt;</p><p style="white-space:pre-wrap">${esc(m.message)}</p>`,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => {});
}

/** POST /api/contact — public contact form. Validated with zod, honeypot, 5 messages per IP per hour. */
export async function POST(req: Request) {
  const parsed = ContactSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    return Response.json({ error: "invalid", fields }, { status: 400 });
  }
  const b = parsed.data;
  // Bots fill every field: pretend it worked, store nothing.
  if (b.website) return Response.json({ ok: true });
  const db = await getDb();
  const rate = await consumeDbRateLimit(db, { namespace: "contact", actors: [requestActor(req)], limit: CONTACT_LIMIT_PER_HOUR, windowMs: 3600_000 });
  if (rate.limited) return rateLimitResponse(rate.retryAfter);
  await db.messages.insertOne({
    _id: newId(), name: b.name, email: b.email.toLowerCase(), subject: b.subject, message: b.message, locale: b.locale, read: false, createdAt: new Date(),
  });
  const info = await db.pages.findOne({ _id: "contact-info" }, { projection: { email: 1 } });
  await forwardByEmail(b, info?.email ?? null);
  return Response.json({ ok: true });
}
