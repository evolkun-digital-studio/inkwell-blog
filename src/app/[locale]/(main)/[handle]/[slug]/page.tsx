import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { ArticleActions } from "@/components/article/actions";
import { ArticleInteractions } from "@/components/article/interactions";
import { ArticleBody } from "@/components/article/body";
import { ArticleCover, Lightbox } from "@/components/article/media";
import { ArticleSidebar } from "@/components/article/sidebar";
import { ViewTracker } from "@/components/article/view-tracker";
import { Comments } from "@/components/article/comments";
import { JsonLd } from "@/components/seo/json-ld";
import { getCommentCount, getPost, getPostBySlug, getSidebarPosts, getTopHighlight, getTranslations as getPostTranslations, isLiked } from "@/lib/queries";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { getVisitorId } from "@/lib/visitor";
import { applyHighlight } from "@/lib/highlight";
import { withHeadingIds } from "@/lib/toc";
import { languageNames, type Locale } from "@/i18n/routing";
import { SITE, SITE_NAME } from "@/lib/config";
import { breadcrumbList, graph, newsArticle } from "@/lib/schema";
import { articleMetadataFields, localeUrl } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { resolveAuthorName } from "@/lib/author-name";

type Params = { locale: string; handle?: string; slug: string };
const username = (h: string) => decodeURIComponent(h).replace(/^@/, "");
const articleRow = ({ locale, handle, slug }: Params) => handle ? getPost(username(handle), slug, locale) : getPostBySlug(slug, locale);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const resolved = await params;
  const { locale } = resolved;
  const row = await articleRow(resolved);
  if (!row) return {};
  const { post, author } = row;
  const translations = await getPostTranslations(post.translationGroupId, post.id);
  const url = `/${locale}/blog/${post.slug}`;
  const metadata = articleMetadataFields(post);
  return {
    title: metadata.title,
    description: metadata.description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries([[locale, url], ...translations.map((t) => [t.locale, `/${t.locale}/blog/${t.slug}`])]),
    },
    openGraph: {
      type: "article", title: metadata.title, description: metadata.description, url, siteName: SITE_NAME, locale,
      images: post.coverImage ? [{ url: post.coverImage, alt: post.coverAlt || post.title }] : undefined,
      publishedTime: post.publishedAt?.toISOString(), modifiedTime: post.updatedAt.toISOString(), authors: [resolveAuthorName(post.byline, author)],
      section: row.category?.name, tags: post.tags.split(",").map((x) => x.trim()).filter(Boolean),
    },
    twitter: { card: "summary_large_image", title: metadata.title, description: metadata.description },
    ...(post.status !== "published" ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  const resolved = await params;
  const { locale, handle } = resolved;
  setRequestLocale(locale);
  const row = await articleRow(resolved);
  if (!row) notFound();
  const { post, author, category } = row;
  if (handle) permanentRedirect(`/${locale}/blog/${post.slug}`);
  // Staff can preview any status (from the admin editor); everyone else only sees published stories.
  if (post.status !== "published" && !isStaff(await getCurrentUser())) notFound();
  const [t, tl, tn] = await Promise.all([getTranslations("article"), getTranslations("listing"), getTranslations("nav")]);
  const [visitorId, settings] = await Promise.all([getVisitorId(), getSettings()]);
  const sidebarCfg = settings.articleSidebar;

  const [commentCount, sidebar, translations, top, liked] = await Promise.all([
    getCommentCount(post.id), sidebarCfg.enabled ? getSidebarPosts(post, locale, sidebarCfg) : Promise.resolve({ hot: [], recent: [], viewed: [] }), getPostTranslations(post.translationGroupId, post.id),
    getTopHighlight(post.id), isLiked(visitorId, post.id),
  ]);
  const { html: withIds } = withHeadingIds(sanitizeRichHtml(post.content));
  const html = applyHighlight(withIds, top?.text);
  const authorName = resolveAuthorName(post.byline, author);
  const metadata = articleMetadataFields(post);
  const tags = post.tags.split(",").map((x) => x.trim()).filter(Boolean);
  const url = localeUrl(locale, `/blog/${post.slug}`);
  const updatedLater = post.publishedAt && post.updatedAt.getTime() - post.publishedAt.getTime() > 86400_000;

  const jsonLd = graph(
    newsArticle(SITE, {
      url, headline: post.title, description: metadata.description,
      image: post.coverImage, datePublished: post.publishedAt, dateModified: post.updatedAt,
      authorName, authorUrl: localeUrl(locale, `/@${author.username}`), section: category?.name, keywords: tags, locale,
    }),
    breadcrumbList([
      { name: tn("home"), url: localeUrl(locale) },
      ...(category ? [{ name: category.name, url: localeUrl(locale, `/category/${category.slug}`) }] : [{ name: tn("blog"), url: localeUrl(locale, "/blog") }]),
      { name: post.title, url },
    ]),
  );

  const typeLabel = tl(`contentType_${post.contentType}` as "contentType_journal");

  return (
    <ArticleInteractions key={post.id} postId={post.id} likes={post.likes} liked={liked} comments={commentCount}>
      <JsonLd data={jsonLd} />
      <ViewTracker postId={post.id} />

      {/* ── header: 720px reading column ── */}
      <figure className="relative mx-auto mt-8 max-w-[1100px] overflow-hidden rounded-tile sm:mt-12">
        {post.coverImage && <ArticleCover src={post.coverImage} alt={post.coverAlt || post.title} />}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 via-45% to-transparent to-70% md:from-black/80 md:via-black/30" aria-hidden />
        <header className="absolute inset-0 flex flex-col items-start justify-end overflow-y-auto p-4 text-left text-white min-[400px]:p-5 md:p-6 lg:p-8">
        {post.status !== "published" && (
          <p className="mb-3"><span className="inline-flex h-8 items-center rounded-full bg-surface px-3 text-[13px] text-ink">{t("preview", { status: post.status })}</span></p>
        )}
        <p className="t-eyebrow mt-0 text-[10px] leading-tight text-white/80 md:text-[13px]">
          {category ? <Link href={`/category/${category.slug}`} className="underline-offset-4 hover:text-ink hover:underline">{category.name}</Link> : typeLabel}
        </p>
        <h1 data-article-title data-speakable="title" className="mt-1.5 max-w-[820px] text-[20px] leading-[1.3] tracking-[-0.015em] text-white [font-weight:500] [overflow-wrap:anywhere] md:mt-3 md:text-[32px] md:tracking-[-0.03em] md:leading-[1.08] md:tracking-[-0.03em] md:[font-family:var(--font-display)]">
          {post.title}
        </h1>
        {post.subtitle && (
          <p data-speakable="summary" className="mt-3 hidden max-w-[680px] text-[14px] leading-5 text-white/85 [overflow-wrap:anywhere] md:mt-4 md:block md:text-[16px] md:leading-7">{post.subtitle}</p>
        )}
        <div className="mt-2.5 flex items-center justify-start gap-2 text-left text-[11px] text-white/85 md:mt-6 md:gap-3 md:text-[14px]">
          <Avatar name={authorName} size={24} className="md:hidden" />
          <Avatar name={authorName} size={32} className="hidden md:inline-flex" />
          <p className="min-w-0">
            <Link href={`/@${author.username}`} className="text-white underline-offset-4 hover:underline">{authorName}</Link>
            <span aria-hidden> · </span>
            <time dateTime={post.publishedAt?.toISOString()}>{formatDate(post.publishedAt, locale)}</time>
            <span aria-hidden> · </span>{tl("minRead", { n: post.readingTime })}
            <span aria-hidden> · </span><a href="#responses" className="inline-flex items-center gap-1 underline-offset-4 hover:underline"><MessageCircle size={14} strokeWidth={1.5} aria-hidden />{t("commentsHeading", { n: commentCount })}</a>
            {updatedLater && <><span aria-hidden> · </span><time dateTime={post.updatedAt.toISOString()}>{t("updatedOn", { date: formatDate(post.updatedAt, locale) })}</time></>}
          </p>
        </div>
        {translations.length > 0 && (
          <p className="mt-2 text-[11px] text-white/85 md:mt-4 md:text-[14px]">
            {t("alsoIn")}:{" "}
            {translations.map((tr, i) => (
              <span key={tr.locale}>{i > 0 && " · "}<Link href={`/blog/${tr.slug}`} locale={tr.locale as Locale} hrefLang={tr.locale} className="text-accent underline-offset-4 hover:underline">{languageNames[tr.locale as Locale]}</Link></span>
            ))}
          </p>
        )}
        </header>
        {post.coverCredit && <figcaption className="absolute bottom-2 left-3 z-[1] text-[12px] text-white/75 [&_a]:underline" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(post.coverCredit) }} />}
      </figure>


      <div className="mx-auto max-w-[1100px] px-4 pb-20 pt-10 sm:px-6 md:pt-12 min-[1100px]:px-0 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:gap-10">
        <article className="min-w-0 text-left">
          <ArticleBody html={html} postId={post.id} topHighlightCount={top?.n} />

          {(category || tags.length > 0) && (
            <ul className="mt-14 flex flex-wrap gap-2" aria-label={t("tags")}>
              {category && <li><Link href={`/category/${category.slug}`} className="chip">{category.name}</Link></li>}
              {tags.map((tag) => (
                <li key={tag}><Link href={`/search?q=${encodeURIComponent(tag)}`} className="chip">{tag}</Link></li>
              ))}
            </ul>
          )}
          <div data-article-end className="mt-10"><ArticleActions /></div>

          <div className="mt-8"><Comments postId={post.id} /></div>
        </article>
        <ArticleSidebar posts={sidebar} headings={{ hot: sidebarCfg.hot.heading, recent: sidebarCfg.recent.heading, viewed: sidebarCfg.viewed.heading }} />
      </div>

      <Lightbox />
    </ArticleInteractions>
  );
}
