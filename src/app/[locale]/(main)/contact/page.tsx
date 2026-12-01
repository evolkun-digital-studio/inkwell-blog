import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Mail, MapPin, Phone } from "lucide-react";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { ContactForm } from "@/components/contact/contact-form";
import { JsonLd } from "@/components/seo/json-ld";
import { getPage, pick } from "@/lib/queries";
import { SITE } from "@/lib/config";
import { breadcrumbList, contactPage, graph } from "@/lib/schema";
import { localeUrl, pageMetadata } from "@/lib/seo";
import { safeMapEmbed } from "@/lib/map-embed";
import { sanitizeRichHtml } from "@/lib/sanitize-html";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const p = await getPage("contact-info");
  if (!p) return {};
  return pageMetadata({ locale, path: "/contact", title: pick(p.metaTitle, locale) || pick(p.title, locale), description: pick(p.metaDescription, locale) || pick(p.intro, locale) });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [p, t, tn] = await Promise.all([getPage("contact-info"), getTranslations("contact"), getTranslations("nav")]);
  if (!p) notFound();
  const title = pick(p.title, locale);
  const url = localeUrl(locale, "/contact");
  const map = safeMapEmbed(p.mapEmbedUrl);
  const link = "text-accent underline-offset-4 hover:underline [overflow-wrap:anywhere]";
  const details = [
    p.email && { icon: Mail, label: t("emailLabel"), value: <a href={`mailto:${p.email}`} className={link}>{p.email}</a> },
    p.phone && { icon: Phone, label: t("phoneLabel"), value: <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className={link}>{p.phone}</a> },
    p.address && { icon: MapPin, label: t("addressLabel"), value: <address className="whitespace-pre-line not-italic">{p.address}</address> },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: React.ReactNode }[];

  return (
    <>
      <JsonLd data={graph(
        contactPage(SITE, { url, name: pick(p.metaTitle, locale) || title, description: pick(p.metaDescription, locale) || pick(p.intro, locale), locale, email: p.email, phone: p.phone }),
        breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: tn("contact"), url }]),
      )} />
      <PageHeader eyebrow={t("eyebrow")} title={title} intro={pick(p.intro, locale)}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: tn("contact") }]} />} />

      <div className="mx-auto grid max-w-page gap-10 px-5 pb-20 sm:px-6 md:pb-32 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <section aria-labelledby="form-title" className="min-w-0 lg:col-span-7">
          <h2 id="form-title" className="text-[28px] leading-tight tracking-[-0.02em] text-ink [font-weight:500]">{t("formTitle")}</h2>
          <div className="mt-8"><ContactForm /></div>
        </section>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          <aside aria-labelledby="details-title" className="tile p-7 sm:p-8">
            <h2 id="details-title" className="text-[22px] leading-tight tracking-[-0.015em] text-ink [font-weight:500]">{t("detailsTitle")}</h2>
            <div className="article-body mt-3 text-[16px] text-ink-soft sm:text-[16px]" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(pick(p.content, locale)) }} />
            {details.length > 0 && (
              <dl className="mt-6 space-y-5">
                {details.map((d) => (
                  <div key={d.label} className="flex gap-3">
                    <d.icon size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-ink-soft" aria-hidden />
                    <div className="min-w-0"><dt className="text-[13px] text-ink-soft">{d.label}</dt><dd className="mt-0.5 text-[16px] text-ink">{d.value}</dd></div>
                  </div>
                ))}
              </dl>
            )}
          </aside>
          {map && (
            <div className="overflow-hidden rounded-tile bg-surface">
              <iframe src={map} title={t("mapTitle")} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="aspect-[4/3] w-full border-0" allowFullScreen />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
