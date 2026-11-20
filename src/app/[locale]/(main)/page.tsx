import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { PostCard, postHref } from "@/components/posts/cards";
import { FadeImage } from "@/components/site/fade-image";
import { ArrowLink, Section, SectionHead } from "@/components/site/section";
import { EmptyState } from "@/components/ui/empty-state";
import { getHomeData, getPostContents, type FeedPost } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { getVisitorId } from "@/lib/visitor";
import { SITE_NAME } from "@/lib/config";
import { pageMetadata } from "@/lib/seo";
import { storyOutline } from "@/lib/toc";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const [s, t] = await Promise.all([getSettings(), getTranslations({ locale, namespace: "home" })]);
  return pageMetadata({ locale, path: "/", title: `${SITE_NAME} – ${s.siteTagline}`, absoluteTitle: true, description: t("metaDescription") });
}

const time = (p: FeedPost) => (p.publishedAt ? new Date(p.publishedAt).getTime() : 0);

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tl, settings, data] = await Promise.all([getTranslations("home"), getTranslations("listing"), getSettings(), getHomeData(locale, await getVisitorId())]);
  const { hero: featured, news, blog, categories } = data;
  const label = (p: FeedPost) => p.categoryName ?? tl(`contentType_${p.contentType}` as "contentType_journal");

  // Each story appears once: lead (under the hero) → latest news → featured block → blog.
  const all = [...news, ...blog].filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i).sort((a, b) => time(b) - time(a));
  const lead = all.find((p) => p.coverImage && p.id !== featured?.id) ?? featured;
  const used = new Set([lead?.id, featured?.id].filter(Boolean) as string[]);
  const latest = news.filter((p) => !used.has(p.id)).slice(0, 4);
  latest.forEach((p) => used.add(p.id));
  const fromBlog = blog.filter((p) => !used.has(p.id));
  const blogItems = fromBlog.slice(0, fromBlog.length >= 6 ? 6 : 3);
  const pick = featured && featured.id !== lead?.id ? featured : null;
  const outline = pick ? storyOutline((await getPostContents([pick.id])).get(pick.id) ?? "").slice(0, 4) : [];
  const chips = categories.filter((c) => c.count > 0);
  const empty = !lead && !news.length && !blog.length;

  return (
    <>
      {/* ── Hero: plain, centred ── */}
      <section aria-labelledby="hero-title" className="mx-auto w-full max-w-page px-5 pb-20 pt-16 sm:px-6 md:pb-32 md:pt-28 lg:px-8">
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <p className="t-eyebrow">{t("heroEyebrowLanguages")}</p>
          <h1 id="hero-title" className="t-display mt-5 text-ink">{settings.siteTagline}</h1>
          <p className="t-body mt-6 max-w-xl text-ink-soft">{t("heroSubtitle")}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/news" className="pill-primary">{t("readLatest")}</Link>
            <Link href="/categories" className="pill-secondary">{t("browseCategories")}</Link>
          </div>
        </div>

        {lead && (
          <article className="group relative mx-auto mt-16 max-w-[1100px] md:mt-24">
            <div className="media aspect-[4/3] rounded-tile sm:aspect-[16/9]">
              {lead.coverImage && (
                <FadeImage src={lead.coverImage} alt={lead.coverAlt || lead.title} fill priority sizes="(min-width: 1140px) 1100px, 100vw" className="zoom object-cover" />
              )}
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-12 md:gap-8">
              <p className="t-eyebrow md:col-span-3 md:pt-2">{label(lead)} · {tl("minRead", { n: lead.readingTime })}</p>
              <div className="min-w-0 md:col-span-9">
                <h2 className="text-[26px] leading-[1.15] tracking-[-0.025em] text-ink [font-weight:500] [overflow-wrap:anywhere] md:text-[34px]">
                  <Link href={postHref(lead)} locale={lead.locale as Locale} className="underline-offset-[6px] after:absolute after:inset-0 after:rounded-tile after:content-[''] group-hover:underline">
                    {lead.title}
                  </Link>
                </h2>
                {lead.subtitle && <p className="t-body mt-3 max-w-2xl text-ink-soft [overflow-wrap:anywhere]">{lead.subtitle}</p>}
              </div>
            </div>
          </article>
        )}
      </section>

      {empty && <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 lg:px-8"><EmptyState title={t("emptyTitle")} text={t("emptyText")} /></div>}

      {/* ── Latest news: 3 columns, the first card spans two ── */}
      {latest.length > 0 && (
        <Section aria-labelledby="news-title" className="pt-0 md:pt-0">
          <SectionHead id="news-title" title={t("newsTitle")} action={<ArrowLink href="/news">{t("allNews")}</ArrowLink>} />
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((p, i) => {
              const wide = i === 0 || (i === 3 && latest.length === 4);
              return (
                <li key={p.id} className={cn(wide && "sm:col-span-2")}>
                  <PostCard post={p} wide={wide} />
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {/* ── Featured story: image left, title + outline right ── */}
      {pick && (
        <Section aria-labelledby="featured-title" className="border-t border-line">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-16">
            <Link href={postHref(pick)} locale={pick.locale as Locale} tabIndex={-1} aria-hidden className="group block lg:col-span-6">
              <div className="media aspect-[4/3] rounded-tile">
                {pick.coverImage && <FadeImage src={pick.coverImage} alt="" fill sizes="(min-width: 1024px) 560px, 100vw" className="zoom object-cover" />}
              </div>
            </Link>
            <div className="min-w-0 lg:col-span-6">
              <p className="t-eyebrow">{t("featuredEyebrow")} · {label(pick)}</p>
              <h2 id="featured-title" className="mt-3 text-[32px] leading-[1.1] tracking-[-0.025em] text-ink [font-weight:500] [overflow-wrap:anywhere] md:text-[40px]">{pick.title}</h2>
              {pick.subtitle && <p className="t-body mt-4 text-ink-soft [overflow-wrap:anywhere]">{pick.subtitle}</p>}
              {outline.length >= 2 && (
                <nav aria-label={t("inThisStory")} className="mt-8">
                  <p className="t-eyebrow">{t("inThisStory")}</p>
                  <ol className="mt-3 border-t border-line">
                    {outline.map((o, i) => (
                      <li key={o.id} className="border-b border-line">
                        <Link href={`${postHref(pick)}#${o.id}`} locale={pick.locale as Locale}
                          className="group flex min-h-14 items-baseline gap-5 py-4 text-[16px] text-ink">
                          <span className="w-6 shrink-0 text-[14px] tabular-nums text-ink-soft">{String(i + 1).padStart(2, "0")}</span>
                          <span className="min-w-0 underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{o.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
              <div className="mt-8"><ArrowLink href={postHref(pick)} locale={pick.locale}>{t("readStory")}</ArrowLink></div>
            </div>
          </div>
        </Section>
      )}

      {/* ── From the blog: snap list on phones, 3 columns on desktop ── */}
      {blogItems.length > 0 && (
        <Section aria-labelledby="blog-title" className="border-t border-line">
          <SectionHead id="blog-title" title={t("blogTitle")} action={<ArrowLink href="/blog">{t("allPosts")}</ArrowLink>} />
          <ul className="no-scrollbar -mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {blogItems.map((p) => (
              <li key={p.id} className="w-[82%] shrink-0 snap-start sm:w-auto"><PostCard post={p} /></li>
            ))}
          </ul>
        </Section>
      )}

      {/* ── Categories: chips ── */}
      {chips.length > 0 && (
        <Section aria-labelledby="topics-title" className="border-t border-line">
          <SectionHead id="topics-title" title={t("categoriesTitle")} action={<ArrowLink href="/categories">{t("allCategories")}</ArrowLink>} />
          <ul className="mt-10 flex flex-wrap gap-2">
            {chips.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="chip">
                  {c.name}<span className="ml-2 text-ink-soft">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!blogItems.length && !latest.length && !empty && (
        <div className="mx-auto max-w-page px-5 pb-20 sm:px-6 lg:px-8"><Link href="/blog" className="link-arrow">{t("allPosts")} <ArrowRight size={16} strokeWidth={1.5} aria-hidden /></Link></div>
      )}
      {/* the newsletter panel and the footer come from the layout */}
    </>
  );
}
