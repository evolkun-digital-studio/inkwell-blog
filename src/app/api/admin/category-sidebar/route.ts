import { revalidatePath } from "next/cache";
import { guard, logActivity, requireAdmin } from "@/lib/auth";
import { CategorySidebarSettings } from "@/lib/category-sidebar";
import { getSettings, saveSettings } from "@/lib/settings";

export const GET = guard(async () => {
  await requireAdmin();
  return Response.json((await getSettings()).categorySidebar);
});

/** Saves the global default and every per-category override in one go. */
export const PUT = guard(async (req: Request) => {
  const admin = await requireAdmin();
  const parsed = CategorySidebarSettings.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid sidebar settings", issues: parsed.error.issues }, { status: 400 });
  await saveSettings({ categorySidebar: parsed.data });
  await logActivity(admin.id, "updated category sidebar");
  revalidatePath("/[locale]/categories", "page");
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
});
