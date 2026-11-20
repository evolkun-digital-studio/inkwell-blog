import { z } from "zod";
import { getDb } from "@/db";
import { guard, requireStaff } from "@/lib/auth";

/** Mark one message (or all) read / unread. */
export const PATCH = guard(async (req: Request) => {
  await requireStaff();
  const parsed = z.object({ id: z.string().optional(), all: z.boolean().optional(), read: z.boolean() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || (!parsed.data.id && !parsed.data.all)) return Response.json({ error: "Invalid request." }, { status: 400 });
  const db = await getDb();
  const { id, all, read } = parsed.data;
  if (all) await db.messages.updateMany({ read: !read }, { $set: { read } });
  else await db.messages.updateOne({ _id: id! }, { $set: { read } });
  return Response.json({ ok: true, unread: await db.messages.countDocuments({ read: false }) });
});

export const DELETE = guard(async (req: Request) => {
  await requireStaff();
  const parsed = z.object({ id: z.string() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const db = await getDb();
  await db.messages.deleteOne({ _id: parsed.data.id });
  return Response.json({ ok: true, unread: await db.messages.countDocuments({ read: false }) });
});
