import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { getDb } from "@/db";
import { readSessionToken } from "@/lib/cookie-name";
import { guard, logActivity, requireStaff } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { LOGIN_ID, normalizeLoginId } from "@/lib/staff";

const Body = z.object({
  currentPassword: z.string().min(1).max(200),
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().regex(LOGIN_ID).optional(),
  newPassword: z.string().min(12).max(200).optional(),
});

/** Any staff member: change their own name, login ID and/or password (current password required). */
export const PATCH = guard(async (req: Request) => {
  const me = await requireStaff();
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: "Check the fields: login ID without spaces, new password of at least 12 characters." }, { status: 400 });
  }
  const b = parsed.data;
  const db = await getDb();
  const user = await db.users.findOne({ _id: me.id });
  if (!user || !verifyPassword(b.currentPassword, user.passwordHash)) {
    return Response.json({ error: "Your current password is wrong." }, { status: 403 });
  }
  const set: Record<string, string> = {};
  const changed: string[] = [];
  if (b.name && b.name !== user.name) { set.name = b.name; changed.push("name"); }
  if (b.email) {
    const email = normalizeLoginId(b.email);
    if (email !== user.email) {
      if (await db.users.findOne({ email, _id: { $ne: me.id } })) return Response.json({ error: "That login ID is already in use." }, { status: 409 });
      set.email = email; changed.push("login ID");
    }
  }
  if (b.newPassword) { set.passwordHash = hashPassword(b.newPassword); changed.push("password"); }
  if (!changed.length) return Response.json({ ok: true, changed });

  await db.users.updateOne({ _id: me.id }, { $set: set });
  if (b.newPassword) {
    // sign out every other device; this browser stays signed in
    const token = readSessionToken(await cookies()) ?? "";
    const current = createHash("sha256").update(token).digest("hex");
    await db.sessions.deleteMany({ userId: me.id, _id: { $ne: current } });
  }
  await logActivity(me.id, `changed their ${changed.join(", ")}`);
  return Response.json({ ok: true, changed });
});
