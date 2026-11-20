import { z } from "zod";
import { getDb } from "@/db";
import { createSession, isStaff } from "@/lib/auth";
import { clientIp, hit } from "@/lib/api";
import { verifyPassword } from "@/lib/password";

/** `email` is the login ID: an email address or a simple id such as "inkwell@admin". */
const Body = z.object({ email: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) });

export async function POST(req: Request) {
  if (hit(`login:${clientIp(req)}`, 10)) return Response.json({ error: "Too many attempts. Wait a minute and try again." }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Enter your login ID and password." }, { status: 400 });
  let db;
  try { db = await getDb(); } catch (e) {
    console.error("[db] connection failed:", (e as Error).message);
    return Response.json({ error: "Can't connect to the database. Check MONGODB_URI in .env and add your IP in MongoDB Atlas → Network Access." }, { status: 503 });
  }
  const user = await db.users.findOne({ email: parsed.data.email.toLowerCase() });
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return Response.json({ error: "Wrong login ID or password." }, { status: 401 });
  }
  // Only staff have accounts; anything else (e.g. legacy reader accounts) can't sign in.
  if (!isStaff(user)) return Response.json({ error: "This account has no admin access." }, { status: 403 });
  await createSession(user._id);
  return Response.json({ ok: true, role: user.role });
}
