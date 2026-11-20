import { redirect } from "next/navigation";
import { CategoriesManager, type CategoryRow } from "@/components/studio/categories-manager";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { studioCategories } from "@/lib/studio-queries";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  if (!isAdmin(await getCurrentUser())) redirect("/admin");
  const rows = await studioCategories();
  return (
    <div>
      <h2 className="text-[40px] leading-tight">Categories</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Shared by English, Dutch and French — each has its own name and description per language.</p>
      <CategoriesManager initial={rows.map((c) => ({
        id: c.id, slug: c.slug, name: c.name, description: c.description, icon: c.icon, color: c.color, coverImage: c.coverImage, coverAlt: c.coverAlt, order: c.order, posts: c.posts,
      }) satisfies CategoryRow)} />
    </div>
  );
}
