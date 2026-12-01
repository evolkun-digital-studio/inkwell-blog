import { z } from "zod";
import { getDb, newId } from "@/db";
import { guard, logActivity, requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { LOGIN_ID, normalizeLoginId, removeStaffAccount } from "@/lib/staff";
import { slugify } from "@/lib/utils";

const Role = z.enum(["admin", "subadmin"]);
const Create = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().regex(LOGIN_ID), password: z.string().min(12).max(200), role: Role });
const Patch = z.object({ id: z.string(), role: Role });
const Delete = z.object({ id: z.string() });

/** Admin: add a team member (admin / sub-admin). */
export const POST = guard(async (req: Request) => {
  const admin = await requireAdmin();
  const parsed = Create.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Name, a login ID or email (no spaces) and a password of 12+ characters are required." }, { status: 400 });
  const { name, password, role } = parsed.data;
  const email = normalizeLoginId(parsed.data.email);
  const db = await getDb();
  if (await db.users.findOne({ email })) return Response.json({ error: "That login ID is already in use." }, { status: 409 });
  const _id = newId();
  const username = `${slugify(name).replace(/-/g, "")}${Math.floor(Math.random() * 900 + 100)}`;
  await db.users.insertOne({ _id, name, email, username, role, passwordHash: hashPassword(password), avatar: null, bio: null, createdAt: new Date() });
  await logActivity(admin.id, `added ${role} ${name}`);
  return Response.json({ id: _id });
});

/** Admin: change a team member's role. */
export const PATCH = guard(async (req: Request) => {
  const admin = await requireAdmin();
  const parsed = Patch.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { id, role } = parsed.data;
  const db = await getDb();
  if (role !== "admin" && id === admin.id) {
    const others = await db.users.countDocuments({ role: "admin", _id: { $ne: id } });
    if (others === 0) return Response.json({ error: "You're the only admin — promote someone else first." }, { status: 400 });
  }
  const target = await db.users.findOne({ _id: id }, { projection: { name: 1 } });
  if (!target) return Response.json({ error: "User not found" }, { status: 404 });
  await db.users.updateOne({ _id: id }, { $set: { role } });
  await logActivity(admin.id, `changed role of ${target.name} to ${role}`);
  return Response.json({ ok: true });
});

/** Admin: remove a team member. Their articles move to the admin doing the removal (author name is kept). */
export const DELETE = guard(async (req: Request) => {
  const admin = await requireAdmin();
  const parsed = Delete.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { id } = parsed.data;
  if (id === admin.id) return Response.json({ error: "You can't remove your own account." }, { status: 400 });
  const db = await getDb();
  const target = await db.users.findOne({ _id: id }, { projection: { name: 1, role: 1 } });
  if (!target) return Response.json({ error: "User not found" }, { status: 404 });
  const { moved } = await removeStaffAccount(db, id, admin.id);
  await logActivity(admin.id, `removed ${target.role} ${target.name}${moved ? ` (${moved} article(s) moved to ${admin.name})` : ""}`);
  return Response.json({ ok: true, moved });
});
