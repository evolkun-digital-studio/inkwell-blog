import { z } from "zod";
import { getDb } from "@/db";
import { createSession, isStaff } from "@/lib/auth";
import { verifyPasswordOrDummy } from "@/lib/password";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

/** `email` is the login ID: an email address or a simple id such as "playsphereworld@admin". */
const Body = z.object({ email: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Enter your login ID and password." }, { status: 400 });
  let db;
  try { db = await getDb(); } catch {
    console.error("[db] login database unavailable");
    return Response.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 });
  }
  const normalized = parsed.data.email.toLowerCase();
  const rate = await consumeDbRateLimit(db, { namespace: "login", actors: [requestActor(req), `account:${normalized}`], limit: 10, windowMs: 15 * 60_000 });
  if (rate.limited) return rateLimitResponse(rate.retryAfter, "Too many sign-in attempts. Try again later.");
  const user = await db.users.findOne({ email: normalized });
  const valid = verifyPasswordOrDummy(parsed.data.password, user?.passwordHash);
  if (!user || !valid || !isStaff(user)) {
    return Response.json({ error: "Wrong login ID or password." }, { status: 401 });
  }
  await createSession(user._id);
  return Response.json({ ok: true, role: user.role });
}
