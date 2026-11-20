import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { CardGrid, Pagination, PostCard, PostCardSkeleton, postHref } from "@/components/posts/cards";
import { FilterChips } from "@/components/site/filter-chips";
import { FadeImage } from "@/components/site/fade-image";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { getCategories, getCategoryBySlug, listPosts } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";
import { SITE } from "@/lib/config";
import { breadcrumbList, collectionPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata, pageParam } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = await getCategoryBySlug(slug, locale);
  if (!c) return {};
  const page = pageParam((await searchParams).page);
  const t = await getTranslations({ locale, namespace: "listing" });
  return pageMetadata({
    locale, path: `/category/${c.slug}`, title: page > 1 ? t("pageTitle", { title: c.name, page }) : c.name,
    description: c.description || `${c.name} — ${t("postCount", { n: c.count })}`, image: c.coverImage, query: page > 1 ? `?page=${page}` : "",
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const c = await getCategoryBySlug(decodeURIComponent(slug), locale);
  if (!c) notFound();
  const [t, tn, categories] = await Promise.all([getTranslations("listing"), getTranslations("nav"), getCategories(locale)]);
  const list = await listPosts({ locale, categoryId: c.id, page: pageParam((await searchParams).page), perPage: 12, visitorId: await getVisitorId() });
  const chips = [
    { key: "__all", href: "/categories", label: t("allCategories"), active: false },
    ...categories.filter((x) => x.count > 0 || x.id === c.id).map((x) => ({ key: x.slug, href: `/category/${x.slug}`, label: x.name, active: x.id === c.id })),
  ];

  const url = localeUrl(locale, `/category/${c.slug}`);
  const jsonLd = graph(
    breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: tn("categories"), url: localeUrl(locale, "/categories") }, { name: c.name, url }]),
    collectionPage(SITE, { url, name: c.name, description: c.description, locale, items: list.posts.map((p) => ({ url: localeUrl(p.locale, postHref(p)), name: p.title })) }),
  );

  return (
    <>
      <JsonLd data={jsonLd} />
      <PageHeader eyebrow={`${t("categoryEyebrow")} · ${t("postCount", { n: c.count })}`} title={c.name} intro={c.description}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: tn("categories"), href: "/categories" }, { name: c.name }]} />}
        media={c.coverImage ? (
          <div className="media aspect-[21/9] max-h-[360px] w-full rounded-tile">
            <FadeImage src={c.coverImage} alt={c.coverAlt || c.name} fill priority sizes="(min-width: 1200px) 1136px, 100vw" className="object-cover" />
          </div>
        ) : undefined} />

      <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
        <FilterChips label={t("filterLabel")} chips={chips}
          skeleton={<CardGrid as="div" className="mt-10">{Array.from({ length: 6 }, (_, i) => <PostCardSkeleton key={i} />)}</CardGrid>}>
          {list.posts.length === 0 ? <EmptyState className="mt-10" title={t("noPosts")} text={t("noPostsHint")} /> : (
            <CardGrid className="mt-10">
              {list.posts.map((p) => <li key={p.id}><PostCard post={p} headingLevel={2} priority={!!p.coverImage && list.posts.filter((x) => x.coverImage).indexOf(p) < 6} showExcerpt /></li>)}
            </CardGrid>
          )}
          <Pagination page={list.page} pages={list.pages} basePath={`/category/${c.slug}`} />
        </FilterChips>
      </div>
    </>
  );
}
