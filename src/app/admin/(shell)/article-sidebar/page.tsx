import { redirect } from "next/navigation";
import { ArticleSidebarForm } from "@/components/studio/article-sidebar-settings";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { sidebarPickerPosts } from "@/lib/studio-queries";

export const metadata = { title: "Article sidebar" };

export default async function ArticleSidebarPage() {
  if (!isAdmin(await getCurrentUser())) redirect("/admin");
  const [settings, posts] = await Promise.all([getSettings(), sidebarPickerPosts()]);
  return (
    <div>
      <h2 className="text-[40px] leading-tight">Article sidebar</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Hot Posts, Recently Added and Most Viewed — the recommendations on the right of every article page.</p>
      <ArticleSidebarForm initial={settings.articleSidebar} posts={posts.map((p) => ({ id: p._id, title: p.title, type: p.contentType }))} />
    </div>
  );
}
