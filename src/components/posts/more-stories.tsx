"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeedPostJSON } from "@/lib/queries";
import { formatDate } from "@/lib/utils";
import { FadeImage } from "@/components/site/fade-image";

export function MoreStories({ posts, heading = "More stories", initialVisible = 5, showSearch = true, showSort = true, showDueToday = true, dueDates = {}, descriptions = {}, className = "" }: {
  posts: FeedPostJSON[]; heading?: string; initialVisible?: number; showSearch?: boolean; showSort?: boolean; showDueToday?: boolean; dueDates?: Record<string, string>; descriptions?: Record<string, string>; className?: string;
}) {
  const t = useTranslations("home");
  const tf = useTranslations("feed");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [dueToday, setDueToday] = useState(false);
  const [visible, setVisible] = useState(Math.max(1, initialVisible));
  const today = new Date().toISOString().slice(0, 10);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => (!q || [post.title, post.subtitle, post.categoryName].filter(Boolean).join(" ").toLowerCase().includes(q)) && (!dueToday || dueDates[post.id] === today))
      .sort((a, b) => { const left = a.publishedAt ? new Date(a.publishedAt).getTime() : 0; const right = b.publishedAt ? new Date(b.publishedAt).getTime() : 0; return sort === "newest" ? right - left : left - right; });
  }, [posts, query, sort, dueToday, dueDates, today]);
  const shown = filtered.slice(0, visible);
  return (
    <section aria-labelledby="more-stories-title" className={`hero-more-stories order-3 mx-auto w-full max-w-page px-5 pb-8 pt-10 sm:px-6 md:order-none md:pb-10 md:pt-20 lg:px-8 ${className}`}>
      <div className="flex flex-col gap-5 border-b border-line pb-5 md:flex-row md:items-end md:justify-between">
        <h2 id="more-stories-title" className="t-h2">{heading}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {showSort && <label className="sr-only" htmlFor="more-stories-sort">{t("sortStories")}</label>}
          {showSort && <select id="more-stories-sort" value={sort} onChange={(event) => { setSort(event.target.value as "newest" | "oldest"); setVisible(initialVisible); }} className="h-10 rounded-full border border-line bg-transparent px-3 text-sm"><option value="newest">{t("newest")}</option><option value="oldest">{t("oldest")}</option></select>}
          {showSearch && <label className="flex h-10 items-center gap-2 rounded-full border border-line px-3 text-sm text-ink-soft"><Search size={15} aria-hidden /><span className="sr-only">{t("searchStories")}</span><input value={query} onChange={(event) => { setQuery(event.target.value); setVisible(initialVisible); }} placeholder={t("searchStories")} className="w-32 bg-transparent outline-none placeholder:text-ink-soft sm:w-40" /></label>}
          {showDueToday && <label className="flex h-10 items-center gap-2 px-1 text-sm text-ink-soft"><input type="checkbox" checked={dueToday} onChange={(event) => { setDueToday(event.target.checked); setVisible(initialVisible); }} /> {t("dueToday")}</label>}
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line">
        <ol>
          {shown.map((post, index) => <li key={post.id} className="group border-b border-line last:border-0">
            <Link href={`/@${post.authorUsername}/${post.slug}`} locale={post.locale as Locale} className="grid min-h-[118px] grid-cols-[28px_minmax(0,1fr)_92px] items-center gap-3 px-4 py-4 transition-colors hover:bg-surface sm:grid-cols-[36px_minmax(0,1fr)_120px] sm:gap-5 sm:px-6">
              <span className="self-center text-sm text-ink-soft">{String(index + 1).padStart(2, "0")}</span>
              <span className="min-w-0"><span className="t-eyebrow text-ink-soft">{post.categoryName ?? post.contentType} · {formatDate(post.publishedAt, post.locale)}</span><span className="mt-1 block text-[18px] leading-6 text-ink [font-weight:500] group-hover:underline">{post.title}</span>{(descriptions[post.id] || post.subtitle) && <span className="mt-1 line-clamp-2 block text-sm leading-5 text-ink-soft">{descriptions[post.id] || post.subtitle}</span>}<span className="mt-2 block text-xs text-ink-soft">{tf("minRead", { n: post.readingTime })}</span></span>
              <span className="media aspect-square w-full rounded-xl"><FadeImage src={post.coverImage ?? "/api/images/placeholder"} alt="" fill sizes="(min-width: 640px) 120px, 92px" className="object-cover" /></span>
            </Link>
          </li>)}
        </ol>
        {!shown.length && <p className="px-6 py-10 text-center text-sm text-ink-soft">{t("noStoriesMatch")}</p>}
      </div>
      {visible < filtered.length && <button type="button" onClick={() => setVisible((value) => value + 5)} className="mx-auto mt-6 block rounded-full border border-line px-5 py-2.5 text-sm hover:bg-surface">{t("loadMoreStories")}</button>}
    </section>
  );
}
