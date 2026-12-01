import { getTranslations } from "next-intl/server";
import { MessageCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeedPost } from "@/lib/queries";
import { FadeImage } from "@/components/site/fade-image";
import { cn, formatDate } from "@/lib/utils";

export type CardPost = Pick<FeedPost,
  "id" | "title" | "subtitle" | "slug" | "coverImage" | "coverAlt" | "locale" | "readingTime" | "publishedAt" | "authorName" | "authorUsername" | "categoryName" | "categorySlug" | "contentType" | "commentCount">;

export const postHref = (p: Pick<CardPost, "authorUsername" | "slug">) => `/@${p.authorUsername}/${p.slug}`;
export const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : undefined);

/**
 * Story card: surface tile (24px radius, no border, no shadow), rounded image, then category, title and date
 * underneath — never on top of the picture. Hover: surface → surface-2 and the image scales to 1.02.
 * `wide` is the 2-column lead card in a grid.
 */
export async function PostCard({ post, priority, headingLevel = 3, wide, showExcerpt, sizes }: {
  post: CardPost; priority?: boolean; headingLevel?: 2 | 3; wide?: boolean; showExcerpt?: boolean; sizes?: string;
}) {
  const t = await getTranslations("listing");
  const H = headingLevel === 2 ? "h2" : "h3";
  const label = post.categoryName ?? t(`contentType_${post.contentType}` as "contentType_journal");
  return (
    <article className="tile tile-link group relative flex h-full flex-col p-3">
      <div className={cn("media", wide ? "aspect-[16/10] lg:aspect-[16/9]" : "aspect-[4/3]")}>
        {post.coverImage && (
          <FadeImage src={post.coverImage} alt={post.coverAlt || post.title} fill priority={priority}
            sizes={sizes ?? (wide ? "(min-width: 1024px) 760px, 100vw" : "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw")}
            className="zoom object-cover" />
        )}
      </div>
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4 sm:px-3">
        <p className="t-eyebrow">{label}</p>
        <H className={cn("mt-1.5 text-ink [font-weight:500] [overflow-wrap:anywhere]", wide ? "text-[22px] leading-[1.2] tracking-[-0.02em] md:text-[28px]" : "text-[19px] leading-[1.3] tracking-[-0.015em]")}>
          <Link href={postHref(post)} locale={post.locale as Locale} className="after:absolute after:inset-0 after:rounded-tile after:content-['']">
            {post.title}
          </Link>
        </H>
        {(showExcerpt || wide) && post.subtitle && <p className="mt-2 line-clamp-2 text-[15px] leading-6 text-ink-soft [overflow-wrap:anywhere]">{post.subtitle}</p>}
        <p className="mt-auto flex items-center justify-between gap-3 pt-4 text-[14px] text-ink-soft">
          <time dateTime={iso(post.publishedAt)}>{formatDate(post.publishedAt, post.locale)}</time>
          <span>{t("minRead", { n: post.readingTime })}</span>
          <span className="inline-flex items-center gap-1" aria-label={t("comments", { n: post.commentCount })}>
            <MessageCircle size={14} strokeWidth={1.5} aria-hidden />{post.commentCount}
          </span>
        </p>
      </div>
    </article>
  );
}

/** Grey placeholder in the shape of a PostCard. */
export function PostCardSkeleton() {
  return (
    <div className="tile flex h-full flex-col p-3" aria-hidden>
      <div className="aspect-[4/3] rounded-media bg-surface-2" />
      <div className="space-y-3 px-2 pb-2 pt-4 sm:px-3">
        <div className="h-3 w-20 rounded-full bg-surface-2" /><div className="h-5 w-4/5 rounded-full bg-surface-2" /><div className="h-3 w-1/2 rounded-full bg-surface-2" />
      </div>
    </div>
  );
}

/** Standard 3-column story grid (1 column on phones, 2 on tablets). */
export function CardGrid({ children, className, as: Tag = "ul" }: { children: React.ReactNode; className?: string; as?: "ul" | "div" }) {
  return <Tag className={cn("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", className)}>{children}</Tag>;
}

/** Numbered pagination that keeps the other query parameters. */
export async function Pagination({ page, pages, basePath, query = {} }: { page: number; pages: number; basePath: string; query?: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const t = await getTranslations("listing");
  const href = (n: number) => {
    const sp = new URLSearchParams(Object.entries(query).filter(([, v]) => v) as [string, string][]);
    if (n > 1) sp.set("page", String(n));
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  // 1 … 4 5 6 … 12
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const item = "flex h-11 min-w-11 items-center justify-center rounded-full px-4 text-[15px] transition-colors duration-150";
  return (
    <nav aria-label={t("pagination")} className="mt-16 flex flex-col items-start gap-4">
      <ul className="flex flex-wrap items-center gap-1.5">
        <li>
          {page > 1
            ? <Link href={href(page - 1)} rel="prev" className={cn(item, "bg-surface hover:bg-surface-2")}>{t("prev")}</Link>
            : <span className={cn(item, "bg-surface text-ink-soft opacity-60")} aria-disabled>{t("prev")}</span>}
        </li>
        {nums.map((n, i) => (
          <li key={n} className="flex items-center gap-1.5">
            {i > 0 && n - nums[i - 1] > 1 && <span aria-hidden className="px-1 text-ink-soft">…</span>}
            {n === page
              ? <span aria-current="page" className={cn(item, "bg-ink text-canvas")}>{n}</span>
              : <Link href={href(n)} aria-label={t("goToPage", { n })} className={cn(item, "hover:bg-surface")}>{n}</Link>}
          </li>
        ))}
        <li>
          {page < pages
            ? <Link href={href(page + 1)} rel="next" className={cn(item, "bg-surface hover:bg-surface-2")}>{t("next")}</Link>
            : <span className={cn(item, "bg-surface text-ink-soft opacity-60")} aria-disabled>{t("next")}</span>}
        </li>
      </ul>
      <p className="text-[14px] text-ink-soft">{t("pageOf", { page, pages })}</p>
    </nav>
  );
}
