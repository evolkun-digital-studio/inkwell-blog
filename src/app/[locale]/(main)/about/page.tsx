import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Section, SectionHead } from "@/components/site/section";
import { Avatar } from "@/components/ui/avatar";
import { JsonLd } from "@/components/seo/json-ld";
import { getPage, getWriters, pick } from "@/lib/queries";
import { SITE } from "@/lib/config";
import { aboutPage, breadcrumbList, graph } from "@/lib/schema";
import { localeUrl, pageMetadata } from "@/lib/seo";
import { sanitizeRichHtml } from "@/lib/sanitize-html";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const p = await getPage("about");
  if (!p) return {};
  return pageMetadata({ locale, path: "/about", title: pick(p.metaTitle, locale) || pick(p.title, locale), description: pick(p.metaDescription, locale) || pick(p.intro, locale) });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [p, writers, t, tn] = await Promise.all([getPage("about"), getWriters(), getTranslations("about"), getTranslations("nav")]);
  if (!p) notFound();
  const title = pick(p.title, locale);
  const values = p.values[locale as "en"]?.length ? p.values[locale as "en"] : p.values.en;
  const url = localeUrl(locale, "/about");

  return (
    <>
      <JsonLd data={graph(
        aboutPage(SITE, { url, name: pick(p.metaTitle, locale) || title, description: pick(p.metaDescription, locale) || pick(p.intro, locale), locale }),
        breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: tn("about"), url }]),
      )} />
      <PageHeader eyebrow={t("eyebrow")} title={title} intro={pick(p.intro, locale)}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: tn("about") }]} />} />

      {/* mission (editable rich text) */}
      <Section aria-labelledby="mission-title" className="border-t border-line md:py-24">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-16">
          <h2 id="mission-title" className="t-h2 text-ink lg:col-span-4">{t("missionTitle")}</h2>
          <div className="article-body min-w-0 lg:col-span-8 lg:max-w-reading" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(pick(p.content, locale)) }} />
        </div>
      </Section>

      {/* values: numbered rows with thin dividers */}
      {values.length > 0 && (
        <Section aria-labelledby="values-title" className="border-t border-line md:py-24">
          <div className="grid gap-8 lg:grid-cols-12 lg:gap-16">
            <h2 id="values-title" className="t-h2 text-ink lg:col-span-4">{t("valuesTitle")}</h2>
            <ol className="border-t border-line lg:col-span-8">
              {values.map((v, i) => (
                <li key={i} className="grid grid-cols-[40px_1fr] gap-x-4 border-b border-line py-6">
                  <span className="pt-0.5 text-[14px] tabular-nums text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0">
                    <h3 className="t-h3 text-ink">{v.title}</h3>
                    {v.text && <p className="mt-2 text-[16px] leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{v.text}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Section>
      )}

      {/* team */}
      {writers.length > 0 && (
        <Section aria-labelledby="team-title" className="border-t border-line md:py-24">
          <SectionHead id="team-title" title={t("teamTitle")} intro={t("teamAside")} />
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {writers.map((w) => (
              <li key={w.id} className="tile tile-link relative flex h-full flex-col p-7">
                <Avatar name={w.name} size={56} />
                <h3 className="t-h3 mt-5 text-ink">
                  <Link href={`/@${w.username}`} aria-label={t("viewProfile", { name: w.name })} className="after:absolute after:inset-0 after:rounded-tile after:content-['']">{w.name}</Link>
                </h3>
                <p className="mt-1 text-[14px] text-ink-soft">{t("stories", { n: w.posts })}</p>
                {w.bio && <p className="mt-3 text-[15px] leading-6 text-ink-soft [overflow-wrap:anywhere]">{w.bio}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* say hello */}
      <Section aria-labelledby="cta-title" className="border-t border-line md:py-24">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 id="cta-title" className="t-h2 text-ink">{t("ctaTitle")}</h2>
            <p className="t-body mt-4 text-ink-soft">{t("ctaText")}</p>
          </div>
          <Link href="/contact" className="pill-primary self-start md:self-auto">{t("ctaButton")}</Link>
        </div>
      </Section>
    </>
  );
}
