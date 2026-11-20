import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { ArticleActions } from "@/components/article/actions";
import { ArticleInteractions } from "@/components/article/interactions";
import { ArticleBody } from "@/components/article/body";
import { ArticleCover, Lightbox } from "@/components/article/media";
import { TableOfContents } from "@/components/article/toc";
import { Comments } from "@/components/article/comments";
import { Breadcrumbs } from "@/components/layout/page-header";
import { CardGrid, PostCard } from "@/components/posts/cards";
import { Section, SectionHead } from "@/components/site/section";
import { JsonLd } from "@/components/seo/json-ld";
import { getComments, getPost, getRelatedPosts, getTopHighlight, getTranslations as getPostTranslations, isLiked } from "@/lib/queries";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { getVisitorId } from "@/lib/visitor";
import { applyHighlight } from "@/lib/highlight";
import { storyOutline, withHeadingIds } from "@/lib/toc";
import { languageNames, type Locale } from "@/i18n/routing";
import { SITE, SITE_NAME } from "@/lib/config";
import { breadcrumbList, graph, newsArticle } from "@/lib/schema";
import { localeUrl } from "@/lib/seo";
import { formatDate, stripHtml } from "@/lib/utils";

type Params = { locale: string; handle: string; slug: string };
const username = (h: string) => decodeURIComponent(h).replace(/^@/, "");

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale, handle, slug } = await params;
  const row = await getPost(username(handle), slug, locale);
  if (!row) return {};
  const { post, author } = row;
  const translations = await getPostTranslations(post.translationGroupId, post.id);
  const url = `/${locale}/@${author.username}/${post.slug}`;
  const description = post.metaDescription || post.subtitle || stripHtml(post.content).slice(0, 155);
  return {
    title: post.metaTitle || post.title,
    description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries([[locale, url], ...translations.map((t) => [t.locale, `/${t.locale}/@${t.username}/${t.slug}`])]),
    },
    openGraph: {
      type: "article", title: post.title, description, url, siteName: SITE_NAME, locale,
      images: post.coverImage ? [{ url: post.coverImage, alt: post.coverAlt || post.title }] : undefined,
      publishedTime: post.publishedAt?.toISOString(), modifiedTime: post.updatedAt.toISOString(), authors: [post.byline || author.name],
      section: row.category?.name, tags: post.tags.split(",").map((x) => x.trim()).filter(Boolean),
    },
    twitter: { card: "summary_large_image", title: post.title, description },
    ...(post.status !== "published" ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  const { locale, handle, slug } = await params;
  setRequestLocale(locale);
  const row = await getPost(username(handle), slug, locale);
  if (!row) notFound();
  const { post, author, category } = row;
  // Staff can preview any status (from the admin editor); everyone else only sees published stories.
  if (post.status !== "published" && !isStaff(await getCurrentUser())) notFound();
  const [t, tl, tn] = await Promise.all([getTranslations("article"), getTranslations("listing"), getTranslations("nav")]);
  const visitorId = await getVisitorId();

  const [comments, related, translations, top, liked] = await Promise.all([
    getComments(post.id), getRelatedPosts(post, visitorId), getPostTranslations(post.translationGroupId, post.id),
    getTopHighlight(post.id), isLiked(visitorId, post.id),
  ]);
  const { html: withIds, toc } = withHeadingIds(post.content);
  const outline = storyOutline(post.content, 6);
  const html = applyHighlight(withIds, top?.text);
  const authorName = post.byline || author.name;
  const tags = post.tags.split(",").map((x) => x.trim()).filter(Boolean);
  const url = localeUrl(locale, `/@${author.username}/${post.slug}`);
  const updatedLater = post.publishedAt && post.updatedAt.getTime() - post.publishedAt.getTime() > 86400_000;

  const jsonLd = graph(
    newsArticle(SITE, {
      url, headline: post.title, description: post.metaDescription || post.subtitle || stripHtml(post.content).slice(0, 155),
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
    <ArticleInteractions postId={post.id} likes={post.likes} liked={liked} comments={comments.length} locale={locale}>
      <JsonLd data={jsonLd} />

      {/* ── header: 720px reading column ── */}
      <header className="mx-auto w-full max-w-[calc(720px+2.5rem)] px-5 pt-10 sm:max-w-[calc(720px+3rem)] sm:px-6 md:pt-16">
        <Breadcrumbs items={[{ name: tn("home"), href: "/" }, category ? { name: category.name, href: `/category/${category.slug}` } : { name: tn("blog"), href: "/blog" }, { name: post.title }]} />
        {post.status !== "published" && (
          <p className="mt-6"><span className="inline-flex h-8 items-center rounded-full bg-surface px-3 text-[13px] text-ink">{t("preview", { status: post.status })}</span></p>
        )}
        <p className="t-eyebrow mt-10">
          {category ? <Link href={`/category/${category.slug}`} className="underline-offset-4 hover:text-ink hover:underline">{category.name}</Link> : typeLabel}
        </p>
        <h1 data-article-title data-speakable="title" className="mt-3 text-[38px] leading-[1.08] tracking-[-0.03em] text-ink [font-family:var(--font-display)] [font-weight:500] [overflow-wrap:anywhere] md:text-[48px] xl:text-[56px]">
          {post.title}
        </h1>
        {post.subtitle && (
          <p data-speakable="summary" className="t-body mt-5 text-ink-soft [overflow-wrap:anywhere] md:text-[20px] md:leading-[1.55]">{post.subtitle}</p>
        )}
        <div className="mt-8 flex items-center gap-3 text-[15px] text-ink-soft">
          <Avatar name={authorName} size={32} />
          <p className="min-w-0">
            <Link href={`/@${author.username}`} className="text-ink underline-offset-4 hover:underline">{authorName}</Link>
            <span aria-hidden> · </span>
            <time dateTime={post.publishedAt?.toISOString()}>{formatDate(post.publishedAt, locale)}</time>
            <span aria-hidden> · </span>{tl("minRead", { n: post.readingTime })}
            {updatedLater && <><span aria-hidden> · </span><time dateTime={post.updatedAt.toISOString()}>{t("updatedOn", { date: formatDate(post.updatedAt, locale) })}</time></>}
          </p>
        </div>
        {translations.length > 0 && (
          <p className="mt-4 text-[14px] text-ink-soft">
            {t("alsoIn")}:{" "}
            {translations.map((tr, i) => (
              <span key={tr.locale}>{i > 0 && " · "}<Link href={`/@${tr.username}/${tr.slug}`} locale={tr.locale as Locale} hrefLang={tr.locale} className="text-accent underline-offset-4 hover:underline">{languageNames[tr.locale as Locale]}</Link></span>
            ))}
          </p>
        )}
      </header>

      {post.coverImage && (
        <figure className="mx-auto mt-12 max-w-[calc(1100px+2.5rem)] px-5 sm:px-6">
          <ArticleCover src={post.coverImage} alt={post.coverAlt || post.title} />
          {post.coverCredit && <figcaption className="mx-auto mt-3 max-w-reading text-[14px] text-ink-soft [&_a]:underline" dangerouslySetInnerHTML={{ __html: post.coverCredit }} />}
        </figure>
      )}

      <div className="mx-auto max-w-page px-5 pb-20 pt-12 sm:px-6 md:pt-16 lg:px-8 xl:grid xl:grid-cols-[220px_minmax(0,720px)_220px] xl:justify-between xl:gap-12">
        {/* left margin (≥1280px): table of contents */}
        <aside className="no-scrollbar sticky top-[calc(var(--nav-h)+32px)] hidden max-h-[calc(100vh-var(--nav-h)-64px)] self-start overflow-y-auto xl:block">
          <TableOfContents items={toc} />
        </aside>

        <article className="mx-auto w-full min-w-0 max-w-reading">
          {outline.length >= 2 && (
            <nav aria-label={t("inThisStory")} className="mb-12 xl:hidden">
              <p className="text-[14px] text-ink [font-weight:500]">{t("inThisStory")}</p>
              <ol className="mt-3 border-t border-line">
                {outline.map((o, i) => (
                  <li key={o.id} className="border-b border-line">
                    <a href={`#${o.id}`} className="flex min-h-12 items-baseline gap-4 py-3 text-[16px] text-ink underline-offset-4 hover:underline">
                      <span className="w-6 shrink-0 text-[14px] tabular-nums text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{o.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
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

          <section aria-labelledby="author-title" className="tile mt-10 flex flex-col gap-4 p-7 sm:flex-row sm:items-start">
            <Avatar name={author.name} size={48} />
            <div className="min-w-0">
              <h2 id="author-title" className="text-[20px] leading-tight tracking-[-0.015em] text-ink [font-weight:500]">{t("writtenBy", { name: authorName })}</h2>
              {author.bio && <p className="mt-2 text-[15px] leading-6 text-ink-soft [overflow-wrap:anywhere]">{author.bio}</p>}
              <Link href={`/@${author.username}`} className="link-arrow mt-2 text-[14px]">{t("moreFrom", { name: author.name })}</Link>
            </div>
          </section>

          <div className="mt-16"><Comments postId={post.id} initial={comments} /></div>
        </article>
        <div aria-hidden className="hidden xl:block" />
      </div>

      {related.length > 0 && (
        <Section aria-labelledby="related-title" className="border-t border-line">
          <SectionHead id="related-title" title={t("related")} />
          <CardGrid className="mt-12">
            {related.map((p) => <li key={p.id}><PostCard post={p} /></li>)}
          </CardGrid>
        </Section>
      )}
      <Lightbox />
    </ArticleInteractions>
  );
}
