import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Search, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { CardGrid, Pagination, PostCard, PostCardSkeleton, postHref } from "@/components/posts/cards";
import { FilterChips } from "@/components/site/filter-chips";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { BLOG_TYPES, getCategories, listPosts } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";
import { SITE } from "@/lib/config";
import { breadcrumbList, collectionPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata, pageParam } from "@/lib/seo";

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
  const categories = await getCategories(locale);
  const active = categories.find((c) => c.slug === sp.cat) ?? null;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const list = await listPosts({ locale, contentTypes: BLOG_TYPES, categoryId: active?.id, q, page: pageParam(sp.page), perPage: PER_PAGE, visitorId: await getVisitorId() });
  const qs = q ? `q=${encodeURIComponent(q)}` : "";
  const chips = [
    { key: "all", href: qs ? `/blog?${qs}` : "/blog", label: t("allCategories"), active: !active },
    ...categories.filter((c) => c.count > 0).map((c) => ({ key: c.slug, href: `/blog?cat=${c.slug}${qs ? `&${qs}` : ""}`, label: c.name, active: active?.id === c.id })),
  ];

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
          {active && <input type="hidden" name="cat" value={active.slug} />}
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
            <Link href={active ? `/blog?cat=${active.slug}` : "/blog"} className="inline-flex min-h-11 items-center gap-1 text-accent underline-offset-4 hover:underline"><X size={14} strokeWidth={1.5} aria-hidden /> {t("clearSearch")}</Link>
          </p>
        )}
        <FilterChips label={t("filterLabel")} chips={chips}
          skeleton={<CardGrid as="div" className="mt-10">{Array.from({ length: 6 }, (_, i) => <PostCardSkeleton key={i} />)}</CardGrid>}>
          {list.posts.length === 0 ? (
            <EmptyState className="mt-10" title={t("noPosts")} text={t("noPostsHint")} />
          ) : (
            <CardGrid className="mt-10">
              {list.posts.map((p) => <li key={p.id}><PostCard post={p} headingLevel={2} priority={!!p.coverImage && list.posts.filter((x) => x.coverImage).indexOf(p) < 6} showExcerpt /></li>)}
            </CardGrid>
          )}
          <Pagination page={list.page} pages={list.pages} basePath="/blog" query={{ cat: active?.slug, q: q || undefined }} />
        </FilterChips>
      </div>
    </>
  );
}
