import { z } from "zod";
import { guard, requireAdmin } from "@/lib/auth";
import { CategorySidebarConfig } from "@/lib/category-sidebar";
import { getCategorySidebarPosts, listPosts } from "@/lib/queries";

const Body = z.object({ categoryId: z.string().min(1).max(64), config: CategorySidebarConfig });

/** Unsaved preview: the lead story and the sidebar the given config would produce for one category (English). */
export const POST = guard(async (req: Request) => {
  await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid preview request" }, { status: 400 });
  const { categoryId, config } = parsed.data;
  const [lead] = (await listPosts({ locale: "en", categoryId, perPage: 1 })).posts;
  const posts = lead ? await getCategorySidebarPosts(categoryId, [lead.id], "en", config) : [];
  const brief = (p: { id: string; title: string; categoryName: string | null; coverImage: string | null }) => ({ id: p.id, title: p.title, category: p.categoryName, coverImage: p.coverImage });
  return Response.json({ lead: lead ? brief(lead) : null, posts: posts.map(brief) });
});
