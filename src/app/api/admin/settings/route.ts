import { z } from "zod";
import { guard, logActivity, requireAdmin } from "@/lib/auth";
import { saveSettings } from "@/lib/settings";

const Body = z.object({
  plagiarismMin: z.number().int().min(0).max(100), siteTagline: z.string().max(120),
}).partial();

export const PUT = guard(async (req: Request) => {
  const admin = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid settings" }, { status: 400 });
  await saveSettings(parsed.data);
  await logActivity(admin.id, "updated settings");
  return Response.json({ ok: true });
});
