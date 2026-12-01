import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeedPost, SidebarPosts } from "@/lib/queries";
import { FadeImage } from "@/components/site/fade-image";
import { postHref, iso } from "@/components/posts/cards";
import { formatDate } from "@/lib/utils";

async function Row({ post }: { post: FeedPost }) {
  const t = await getTranslations("listing");
  const label = post.categoryName ?? t(`contentType_${post.contentType}` as "contentType_journal");
  return (
    <li className="group relative flex items-start gap-4 border-t border-line py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] leading-4 text-ink-soft">{label}</p>
        <h3 className="mt-1 line-clamp-2 text-[15px] leading-[1.35] text-ink [font-weight:500] [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">
          <Link href={postHref(post)} locale={post.locale as Locale} className="after:absolute after:inset-0 after:content-['']">{post.title}</Link>
        </h3>
        <p className="mt-1.5 text-[12px] leading-4 text-ink-soft">
          <time dateTime={iso(post.publishedAt)}>{formatDate(post.publishedAt, post.locale)}</time>
          <span aria-hidden> · </span>{t("minRead", { n: post.readingTime })}
        </p>
      </div>
      <div className="media relative aspect-[4/3] w-[96px] shrink-0 overflow-hidden rounded-[14px] bg-surface-2 sm:w-[112px]">
        {post.coverImage && (
          <FadeImage src={post.coverImage} alt="" fill sizes="112px" loading="lazy" className="object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
        )}
      </div>
    </li>
  );
}

function Block({ id, title, posts }: { id: string; title: string; posts: FeedPost[] }) {
  if (!posts.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-[18px] leading-tight tracking-[-0.01em] text-ink [font-weight:500]">{title}</h2>
      <ul className="rounded-[22px] bg-surface p-5 sm:p-6">
        {posts.map((p) => <Row key={p.id} post={p} />)}
      </ul>
    </section>
  );
}

/** Right-hand recommendations on the article page: hot posts, recently added and most viewed. */
export async function ArticleSidebar({ posts, headings = {} }: { posts: SidebarPosts; headings?: { hot?: string; recent?: string; viewed?: string } }) {
  const t = await getTranslations("article");
  if (!posts.hot.length && !posts.recent.length && !posts.viewed.length) return null;
  return (
    <aside aria-label={t("recommended")} className="mt-16 flex min-w-0 flex-col gap-10 lg:mt-0">
      <Block id="side-hot" title={headings.hot?.trim() || t("hotPosts")} posts={posts.hot} />
      <Block id="side-recent" title={headings.recent?.trim() || t("recentlyAdded")} posts={posts.recent} />
      <Block id="side-viewed" title={headings.viewed?.trim() || t("mostViewed")} posts={posts.viewed} />
    </aside>
  );
}
