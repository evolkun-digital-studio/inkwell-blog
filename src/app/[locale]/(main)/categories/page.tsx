import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { CategoryTile } from "@/components/posts/category-tile";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { getCategories } from "@/lib/queries";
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
  const categories = await getCategories(locale);
  const url = localeUrl(locale, "/categories");

  return (
    <>
      <JsonLd data={graph(
        breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: t("categoriesTitle"), url }]),
        collectionPage(SITE, { url, name: t("categoriesTitle"), description: t("categoriesIntro"), locale, items: categories.map((c) => ({ url: localeUrl(locale, `/category/${c.slug}`), name: c.name })) }),
      )} />
      <PageHeader eyebrow={t("categoriesEyebrow")} title={t("categoriesTitle")} intro={t("categoriesIntro")}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: t("categoriesTitle") }]} />} />
      <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
        {categories.length === 0 ? <EmptyState title={t("noCategories")} /> : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => <li key={c.id}><CategoryTile category={c} /></li>)}
          </ul>
        )}
      </div>
    </>
  );
}
