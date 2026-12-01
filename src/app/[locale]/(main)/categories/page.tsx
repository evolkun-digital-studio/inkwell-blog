import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { getCategories, getCategorySidebarPosts, publishDuePosts } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { effectiveSidebar } from "@/lib/category-sidebar";
import { listPosts } from "@/lib/queries";
import { FeaturedStage } from "@/components/posts/editorial";
import { SITE } from "@/lib/config";
import { breadcrumbList, collectionPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "listing" });
  return pageMetadata({ locale, path: "/categories", title: t("categoriesTitle"), description: t("categoriesIntro") });
}

export default async function CategoriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("listing");
  const tn = await getTranslations("nav");
  await publishDuePosts();
  const [categories, settings] = await Promise.all([getCategories(locale), getSettings()]);
  const categoryStories = await Promise.all(categories.filter((c) => c.count > 0).map(async (c) => {
    const [lead] = (await listPosts({ locale, categoryId: c.id, perPage: 1, skipPublishDue: true })).posts;
    const cfg = effectiveSidebar(settings.categorySidebar, c.id);
    const sidebar = lead ? await getCategorySidebarPosts(c.id, [lead.id], locale, cfg) : [];
    return { category: c, lead, sidebar, heading: cfg.heading };
  }));
  const url = localeUrl(locale, "/categories");

  return (
    <>
      <JsonLd data={graph(
        breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: t("categoriesTitle"), url }]),
        collectionPage(SITE, { url, name: t("categoriesTitle"), description: t("categoriesIntro"), locale, items: categories.map((c) => ({ url: localeUrl(locale, `/category/${c.slug}`), name: c.name })) }),
      )} />
      <PageHeader eyebrow={t("categoriesEyebrow")} title={t("categoriesTitle")} intro={t("categoriesIntro")}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: t("categoriesTitle") }]} />} />
      <div className="mx-auto max-w-page px-5 pb-20 pt-0 sm:px-6 md:pb-32 lg:px-8">
        {categoryStories.length === 0 ? <EmptyState title={t("noCategories")} /> : categoryStories.map(({ category, lead, sidebar, heading }) => <section key={category.id} className="border-b border-line py-10 first:pt-0 last:border-0" aria-labelledby={`category-${category.id}`}><div className="mb-5 flex items-end justify-between gap-4"><div><h2 id={`category-${category.id}`} className="t-h2">{category.name}</h2>{category.description && <p className="mt-2 max-w-2xl text-[15px] leading-6 text-ink-soft">{category.description}</p>}</div><Link href={`/category/${category.slug}`} className="link-arrow shrink-0">{t("allPosts")}</Link></div>{lead && <FeaturedStage posts={[lead, ...sidebar]} heading={heading} />}</section>)}
      </div>
    </>
  );
}
