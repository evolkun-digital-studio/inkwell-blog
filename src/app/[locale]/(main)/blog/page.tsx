import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Search, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Pagination, postHref } from "@/components/posts/cards";
import { EmptyState } from "@/components/ui/empty-state";
import { ArticleRows, FeaturedStage } from "@/components/posts/editorial";
import { JsonLd } from "@/components/seo/json-ld";
import { BLOG_TYPES, listPosts } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";
import { SITE } from "@/lib/config";
import { breadcrumbList, collectionPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata, pageParam } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { FadeImage } from "@/components/site/fade-image";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string; cat?: string; q?: string }> };
const PER_PAGE = 12;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const sp = await searchParams;
  const t = await getTranslations({ locale, namespace: "listing" });
  const page = pageParam(sp.page);
  const title = page > 1 ? t("pageTitle", { title: t("blogTitle"), page }) : t("blogTitle");
  // filtered and searched views are thin duplicates of the main list
  return pageMetadata({ locale, path: "/blog", title, description: t("blogIntro"), query: page > 1 ? `?page=${page}` : "", noindex: !!(sp.q || sp.cat) });
}

export default async function BlogPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const [t, tn] = await Promise.all([getTranslations("listing"), getTranslations("nav")]);
  const q = (sp.q ?? "").trim().slice(0, 100);
  const list = await listPosts({ locale, contentTypes: BLOG_TYPES, q, page: pageParam(sp.page), perPage: PER_PAGE + 4, visitorId: await getVisitorId() });
  const featured = list.posts[0];
  const secondary = list.posts.slice(1, 5);
  const more = list.posts.slice(5);

  const url = localeUrl(locale, "/blog");
  const jsonLd = graph(
    breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: t("blogTitle"), url }]),
    collectionPage(SITE, { url, name: t("blogTitle"), description: t("blogIntro"), locale, items: list.posts.map((p) => ({ url: localeUrl(p.locale, postHref(p)), name: p.title })) }),
  );

  return (
    <>
      <JsonLd data={jsonLd} />
      <PageHeader eyebrow={t("blogEyebrow")} title={t("blogTitle")} intro={t("blogIntro")}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: t("blogTitle") }]} />}>
        <form role="search" action="" className="mt-10 flex w-full max-w-lg items-center gap-2 rounded-full bg-surface p-1.5 pl-5">
          <label htmlFor="blog-q" className="sr-only">{t("search")}</label>
          <Search size={18} strokeWidth={1.5} className="shrink-0 text-ink-soft" aria-hidden />
          <input id="blog-q" name="q" type="search" defaultValue={q} placeholder={t("searchPh")} maxLength={100}
            className="h-10 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-soft" />
          <button className="pill-primary pill-sm">{t("search")}</button>
        </form>
      </PageHeader>

      <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
        {q && (
          <p className="mb-8 flex flex-wrap items-center gap-3 text-[15px] text-ink-soft" role="status">
            <span className="[overflow-wrap:anywhere]">{t("results", { n: list.total, q })}</span>
            <Link href="/blog" className="inline-flex min-h-11 items-center gap-1 text-accent underline-offset-4 hover:underline"><X size={14} strokeWidth={1.5} aria-hidden /> {t("clearSearch")}</Link>
          </p>
        )}
        {!featured ? <EmptyState className="mt-10" title={t("noPosts")} text={t("noPostsHint")} /> : <>
          <section aria-label={t("blogTitle")} className="mt-8 grid gap-5 lg:grid-cols-[1.33fr_1fr]">
            <article className="tile tile-link group relative overflow-hidden">
              <Link href={postHref(featured)} locale={featured.locale as "en"|"nl"|"fr"} aria-label={featured.title} className="absolute inset-0 z-10 rounded-tile focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
              <div className="media relative aspect-video">
                {featured.coverImage && <FadeImage src={featured.coverImage} alt={featured.coverAlt || featured.title} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" aria-hidden />
                <div className="absolute inset-x-0 bottom-0 z-[1] p-5 text-left text-white sm:p-8">
                  <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-white/80">{featured.categoryName ?? t(`contentType_${featured.contentType}` as "contentType_journal")}</p>
                  <h2 className="mt-2 max-w-2xl text-[32px] leading-tight tracking-[-.025em] [font-weight:500]">{featured.title}</h2>
                  {featured.subtitle && <p className="mt-2 line-clamp-2 max-w-xl text-[15px] leading-6 text-white/85">{featured.subtitle}</p>}
                  <p className="mt-4 text-[14px] text-white/80">{formatDate(featured.publishedAt, locale)} · {t("minRead", { n: featured.readingTime })}</p>
                </div>
              </div>
            </article>
            <div className="tile divide-y divide-line px-5 sm:px-6">
              {secondary.map((p) => <article key={p.id} className="relative flex min-h-[130px] items-center gap-4 py-4 first:pt-5 last:pb-5">
                <div className="min-w-0 flex-1"><p className="t-eyebrow">{p.categoryName ?? t(`contentType_${p.contentType}` as "contentType_journal")}</p><h3 className="mt-1 line-clamp-2 text-[18px] leading-snug text-ink [font-weight:500]"><Link href={postHref(p)} locale={p.locale as "en"|"nl"|"fr"} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h3><p className="mt-2 text-[13px] text-ink-soft">{formatDate(p.publishedAt, locale)} · {t("minRead", { n: p.readingTime })}</p></div>
                <div className="media relative aspect-[4/3] w-24 shrink-0 sm:w-28">{p.coverImage && <FadeImage src={p.coverImage} alt={p.coverAlt || p.title} fill sizes="112px" className="object-cover" />}</div>
              </article>)}
            </div>
          </section>
          {more.length > 0 && <section className="mt-16" aria-labelledby="more-articles"><h2 id="more-articles" className="t-h2">More articles</h2><ArticleRows posts={more} className="mt-6" /></section>}
          <Pagination page={list.page} pages={list.pages} basePath="/blog" query={{ q: q || undefined }} />
        </>}
      </div>
    </>
  );
}
