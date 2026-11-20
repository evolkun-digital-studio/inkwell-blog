import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Pagination, PostCard, postHref } from "@/components/posts/cards";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { NEWS_TYPES, listPosts, type FeedPost } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";
import { SITE } from "@/lib/config";
import { breadcrumbList, collectionPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata, pageParam } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> };
const PER_PAGE = 16;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = pageParam((await searchParams).page);
  const t = await getTranslations({ locale, namespace: "listing" });
  return pageMetadata({ locale, path: "/news", title: page > 1 ? t("pageTitle", { title: t("newsTitle"), page }) : t("newsTitle"), description: t("newsIntro"), query: page > 1 ? `?page=${page}` : "" });
}

/** Today / This week / Earlier, based on the server's calendar day. */
function group(posts: FeedPost[]) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const week = new Date(start.getTime() - 6 * 86400_000);
  const out = { today: [] as FeedPost[], thisWeek: [] as FeedPost[], earlier: [] as FeedPost[] };
  for (const p of posts) {
    const d = p.publishedAt ? new Date(p.publishedAt) : new Date(0);
    (d >= start ? out.today : d >= week ? out.thisWeek : out.earlier).push(p);
  }
  return out;
}

export default async function NewsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tn] = await Promise.all([getTranslations("listing"), getTranslations("nav")]);
  const list = await listPosts({ locale, contentTypes: NEWS_TYPES, page: pageParam((await searchParams).page), perPage: PER_PAGE, visitorId: await getVisitorId() });
  const groups = group(list.posts);
  let first = list.page === 1; // the newest story on page 1 gets the wide card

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
        {(["today", "thisWeek", "earlier"] as const).map((k) => {
          if (!groups[k].length) return null;
          return (
            <section key={k} aria-labelledby={`g-${k}`} className="mt-16 first:mt-0">
              <h2 id={`g-${k}`} className="border-t border-line pt-5 text-[15px] text-ink-soft [font-family:var(--font-sans)] [letter-spacing:0]">{t(k)}</h2>
              <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {groups[k].map((p) => {
                  const wide = first;
                  first = false;
                  return <li key={p.id} className={cn(wide && "sm:col-span-2")}><PostCard post={p} wide={wide} priority={wide} headingLevel={3} /></li>;
                })}
              </ul>
            </section>
          );
        })}
        <Pagination page={list.page} pages={list.pages} basePath="/news" />
      </div>
    </>
  );
}
