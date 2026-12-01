import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { JsonLd } from "@/components/seo/json-ld";
import { getPage, pick } from "@/lib/queries";
import { breadcrumbList, graph } from "@/lib/schema";
import { localeUrl, pageMetadata } from "@/lib/seo";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { withHeadingIds } from "@/lib/toc";

type Key = "privacy-policy" | "disclaimer";

export async function legalMetadata(key: Key, locale: string): Promise<Metadata> {
  const p = await getPage(key);
  if (!p) return {};
  return pageMetadata({ locale, path: `/${key}`, title: pick(p.metaTitle, locale) || pick(p.title, locale), description: pick(p.metaDescription, locale) || pick(p.intro, locale) });
}

/** Privacy policy / disclaimer: editable rich text, "Last updated" date and an auto-generated table of contents. */
export async function LegalPage({ pageKey, locale }: { pageKey: Key; locale: string }) {
  const p = await getPage(pageKey);
  if (!p) notFound();
  const [t, tn] = await Promise.all([getTranslations("legal"), getTranslations("nav")]);
  const title = pick(p.title, locale);
  const { html, toc } = withHeadingIds(sanitizeRichHtml(pick(p.content, locale)));
  let h2 = 0;
  const numbered = toc.map((i) => ({ ...i, n: i.level === 2 ? ++h2 : 0 }));
  const updated = new Date(p.updatedAt);
  const date = updated.toLocaleDateString(locale === "en" ? "en-GB" : locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <JsonLd data={graph(breadcrumbList([{ name: tn("home"), url: localeUrl(locale) }, { name: title, url: localeUrl(locale, `/${pageKey}`) }]))} />
      <PageHeader eyebrow={t("lastUpdated", { date })} title={title} intro={pick(p.intro, locale)}
        crumbs={<Breadcrumbs items={[{ name: tn("home"), href: "/" }, { name: title }]} />} />

      <div className="mx-auto flex max-w-page flex-col gap-12 px-5 pb-20 sm:px-6 md:pb-32 lg:flex-row lg:gap-16 lg:px-8">
        {toc.length > 1 && (
          <nav aria-labelledby="toc-title" className="lg:sticky lg:top-[calc(var(--nav-h)+32px)] lg:h-fit lg:w-[260px] lg:shrink-0">
            <h2 id="toc-title" className="text-[14px] text-ink [font-family:var(--font-sans)] [font-weight:500] [letter-spacing:0]">{t("contents")}</h2>
            <ol className="mt-3 border-t border-line text-[15px]">
              {numbered.map((i) => (
                <li key={i.id} className={i.level === 3 ? "pl-8" : ""}>
                  <a href={`#${i.id}`} className="flex min-h-11 items-baseline gap-3 border-b border-line py-2.5 text-ink-soft hover:text-ink">
                    {i.level === 2 && <span className="w-5 shrink-0 text-[13px] tabular-nums">{String(i.n).padStart(2, "0")}</span>}
                    <span className="min-w-0 [overflow-wrap:anywhere]">{i.text}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <article className="article-body min-w-0 max-w-reading flex-1" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </>
  );
}
