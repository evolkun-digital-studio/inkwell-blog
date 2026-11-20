import { z } from "zod";
import { getDb } from "@/db";
import { guard, requireStaff } from "@/lib/auth";

const csvCell = (v: string) => (/[",\n\r]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"` : v);

/** GET /api/admin/subscribers?format=csv — downloads every newsletter subscriber as CSV (staff only). */
export const GET = guard(async () => {
  await requireStaff();
  const db = await getDb();
  const rows = await db.subscribers.find().sort({ createdAt: -1 }).toArray();
  const lines = ["email,language,consent,signed_up", ...rows.map((r) => [r.email, r.locale, r.consent ? "yes" : "no", r.createdAt.toISOString()].map(csvCell).join(","))];
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});

/** DELETE { id } — removes one subscriber (e.g. after an unsubscribe request). */
export const DELETE = guard(async (req: Request) => {
  await requireStaff();
  const parsed = z.object({ id: z.string() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const db = await getDb();
  await db.subscribers.deleteOne({ _id: parsed.data.id });
  return Response.json({ ok: true, total: await db.subscribers.countDocuments() });
});
