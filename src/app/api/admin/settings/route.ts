import { z } from "zod";
import { guard, logActivity, requireAdmin } from "@/lib/auth";
import { saveSettings } from "@/lib/settings";

const Section = z.object({ enabled: z.boolean(), heading: z.string().max(60), postIds: z.array(z.string()).max(6), autoFill: z.boolean() });

const Body = z.object({
  articleSidebar: z.object({ enabled: z.boolean(), perList: z.number().int().min(3).max(6), hot: Section, recent: Section, viewed: Section }),
  plagiarismMin: z.number().int().min(0).max(100), siteTagline: z.string().max(120),
  homepageShowcase: z.object({ postIds: z.array(z.string()).max(5), autoplay: z.boolean(), interval: z.number().int().min(3000).max(60000) }),
  topBlogs: z.object({ postIds: z.array(z.string()).max(3), enabled: z.boolean(), heading: z.string().max(80) }),
  moreStories: z.object({ postIds: z.array(z.string()).max(50), enabled: z.boolean(), heading: z.string().max(80), initialVisible: z.number().int().min(1).max(20), showSearch: z.boolean(), showSort: z.boolean(), showDueToday: z.boolean(), dueDates: z.record(z.string(), z.string()).default({}), descriptions: z.record(z.string(), z.string().max(300)).default({}) }),
  comments: z.object({ guestsAllowed: z.boolean(), approveNewGuests: z.boolean() }),
}).partial();

export const PUT = guard(async (req: Request) => {
  const admin = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid settings" }, { status: 400 });
  await saveSettings(parsed.data);
  await logActivity(admin.id, "updated settings");
  return Response.json({ ok: true });
});
