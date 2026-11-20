import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SavedList } from "@/components/feed/saved-list";
import { PageHeader } from "@/components/layout/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("savedTitle"), robots: { index: false } };
}

export default async function SavedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  return (
    <>
      <PageHeader title={t("savedTitle")} intro={t("savedHint")} />
      <div className="mx-auto w-full max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
        <div className="max-w-reading"><SavedList /></div>
      </div>
    </>
  );
}
