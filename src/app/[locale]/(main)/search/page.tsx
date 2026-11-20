import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { CardGrid, PostCard } from "@/components/posts/cards";
import { EmptyState } from "@/components/ui/empty-state";
import { getFeed } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "pages" });
  // search results are never indexed
  return { title: t("searchTitle"), robots: { index: false, follow: true } };
}

export default async function SearchPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const [t, tp, tl] = await Promise.all([getTranslations("feed"), getTranslations("pages"), getTranslations("listing")]);
  const { posts } = q ? await getFeed(locale, "foryou", { q, limit: 30, visitorId: await getVisitorId() }) : { posts: [] };

  return (
    <>
      <PageHeader eyebrow={tp("searchTitle")} title={q ? t("searchResults", { q }) : tp("searchTitle")} intro={q ? null : tp("searchIntro")}>
        <form role="search" action="" className="mt-10 flex w-full max-w-lg items-center gap-2 rounded-full bg-surface p-1.5 pl-5">
          <label htmlFor="search-q" className="sr-only">{tl("search")}</label>
          <Search size={18} strokeWidth={1.5} className="shrink-0 text-ink-soft" aria-hidden />
          <input id="search-q" name="q" type="search" defaultValue={q} maxLength={100} placeholder={tl("search")}
            className="h-10 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-soft" />
          <button className="pill-primary pill-sm">{tl("search")}</button>
        </form>
      </PageHeader>
      <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
        {q && posts.length === 0 && <EmptyState title={t("noResultsTitle")} text={t("noResults")} />}
        {posts.length > 0 && (
          <CardGrid>
            {posts.map((p) => <li key={p.id}><PostCard post={p} headingLevel={2} showExcerpt /></li>)}
          </CardGrid>
        )}
      </div>
    </>
  );
}
