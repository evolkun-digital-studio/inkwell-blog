import { ArticlesTable } from "@/components/studio/articles-table";
import { studioArticles, studioCounts } from "@/lib/studio-queries";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { SITE_NAME } from "@/lib/config";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; type?: string; sort?: string }> }) {
  const sp = await searchParams;
  const [rows, counts, user] = await Promise.all([studioArticles(sp), studioCounts(), getCurrentUser()]);
  return (
    <div>
      <h2 className="text-[34px] tracking-tight">Articles</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Everything you’ve written for the {SITE_NAME} journal.</p>
      <ArticlesTable rows={rows.map((r) => ({ ...r, publishedAt: r.publishedAt?.toISOString() ?? null, scheduledAt: r.scheduledAt?.toISOString() ?? null,
        updatedAt: r.updatedAt.toISOString(), deletedAt: r.deletedAt?.toISOString() ?? null }))}
        counts={counts} tab={sp.tab ?? "all"} q={sp.q ?? ""} type={sp.type ?? "all"} sort={sp.sort ?? "updated"} admin={isAdmin(user)} />
    </div>
  );
}
