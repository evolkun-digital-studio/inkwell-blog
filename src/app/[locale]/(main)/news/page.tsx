import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Pagination, postHref } from "@/components/posts/cards";
import { ArticleRows, FeaturedStage } from "@/components/posts/editorial";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { NEWS_TYPES, listPosts } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";
import { SITE } from "@/lib/config";
import { breadcrumbList, collectionPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata, pageParam } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> };
const PER_PAGE = 16;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = pageParam((await searchParams).page);
  const t = await getTranslations({ locale, namespace: "listing" });
  return pageMetadata({ locale, path: "/news", title: page > 1 ? t("pageTitle", { title: t("newsTitle"), page }) : t("newsTitle"), description: t("newsIntro"), query: page > 1 ? `?page=${page}` : "" });
}

export default async function NewsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tn] = await Promise.all([getTranslations("listing"), getTranslations("nav")]);
  const list = await listPosts({ locale, contentTypes: NEWS_TYPES, page: pageParam((await searchParams).page), perPage: PER_PAGE, visitorId: await getVisitorId() });
  const stage = list.page === 1 ? list.posts.slice(0, 5) : [];
  const remaining = list.page === 1 ? list.posts.slice(5) : list.posts;

  const url = localeUrl(locale, "/news");
  const jsonLd = graph(
    breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: t("newsTitle"), url }]),
    collectionPage(SITE, { url, name: t("newsTitle"), description: t("newsIntro"), locale, items: list.posts.map((p) => ({ url: localeUrl(p.locale, postHref(p)), name: p.title })) }),
  );

  return (
    <>
      <JsonLd data={jsonLd} />
      <PageHeader eyebrow={t("newsEyebrow")} title={t("newsTitle")} intro={t("newsIntro")}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: t("newsTitle") }]} />} />

      <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
        {list.posts.length === 0 && <EmptyState title={t("noPosts")} text={t("noPostsHint")} />}
        {stage.length > 0 && <FeaturedStage posts={stage} />}
        {remaining.length > 0 && <section className="mt-14" aria-labelledby="latest-news"><h2 id="latest-news" className="t-h2 mb-6">{t("newsTitle")}</h2><ArticleRows posts={remaining} /></section>}
        <Pagination page={list.page} pages={list.pages} basePath="/news" />
      </div>
    </>
  );
}
