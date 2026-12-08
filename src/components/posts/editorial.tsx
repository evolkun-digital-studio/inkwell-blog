import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeedPost } from "@/lib/queries";
import { FadeImage } from "@/components/site/fade-image";
import { formatDate } from "@/lib/utils";
import { postHref } from "./cards";

type Story = Pick<FeedPost, "id"|"title"|"subtitle"|"slug"|"coverImage"|"coverAlt"|"locale"|"readingTime"|"publishedAt"|"authorName"|"authorUsername"|"categoryName"|"contentType">;
const label = (p: Story, t: (key: string) => string) => p.categoryName || t(`contentType_${p.contentType}`);

export async function FeaturedShowcase({ posts, ariaLabel, compactCards = false }: { posts: Story[]; ariaLabel?: string; compactCards?: boolean }) {
  const t = await getTranslations("listing");
  const [featured, ...secondary] = posts;
  if (!featured) return null;
  const compactStory = (p: Story, standalone = false) => (
    <article key={p.id} className={standalone ? "tile relative flex min-h-[130px] min-w-0 items-center gap-4 px-5 py-5 sm:px-6" : "relative flex min-h-[156px] items-center gap-5 py-4 first:pt-5 last:pb-5"}>
      <div className="min-w-0 flex-1">
        <p className="t-eyebrow">{label(p, t)}</p>
        <h3 className="mt-1 line-clamp-2 text-[18px] leading-snug text-ink [font-weight:500] [overflow-wrap:anywhere]">
          <Link href={postHref(p)} locale={p.locale as Locale} className="after:absolute after:inset-0 after:rounded-tile after:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">{p.title}</Link>
        </h3>
        <p className="mt-2 text-[13px] text-ink-soft">{formatDate(p.publishedAt, p.locale)} · {t("minRead", { n: p.readingTime })}</p>
      </div>
      <div className={standalone ? "media relative aspect-[4/3] w-24 shrink-0 sm:w-28" : "media relative aspect-square w-28 shrink-0 sm:w-36"}>
        {p.coverImage && <FadeImage src={p.coverImage} alt={p.coverAlt || p.title} fill sizes={standalone ? "112px" : "(min-width: 640px) 144px, 112px"} className="object-cover" />}
      </div>
    </article>
  );
  if (compactCards) return <section aria-label={ariaLabel ?? t("blogTitle")} className="grid gap-5 md:grid-cols-2">{posts.map((post) => compactStory(post, true))}</section>;
  return (
    <section aria-label={ariaLabel ?? t("blogTitle")} className="grid items-start gap-5 lg:grid-cols-[1.33fr_1fr]">
      <article className="tile tile-link group relative h-full min-h-[420px] overflow-hidden sm:min-h-[480px]">
        <Link href={postHref(featured)} locale={featured.locale as Locale} aria-label={featured.title} className="absolute inset-0 z-10 rounded-tile focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
        <div className="media relative h-full min-h-[420px] overflow-hidden sm:min-h-[480px]">
          {featured.coverImage && <FadeImage src={featured.coverImage} alt={featured.coverAlt || featured.title} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover object-center" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 via-45% to-transparent md:from-black/80 md:via-black/25 md:via-50%" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 z-[1] p-4 text-left text-white min-[400px]:p-5 md:p-8">
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/80 md:text-[12px]">{label(featured, t)}</p>
            <h2 className="mt-1.5 max-w-2xl text-[20px] leading-[1.3] tracking-[-.015em] [font-weight:500] [overflow-wrap:anywhere] md:mt-2 md:text-[32px] md:leading-tight md:tracking-[-.025em]">{featured.title}</h2>
            {featured.subtitle && <p className="mt-2 hidden line-clamp-2 max-w-xl text-[15px] leading-6 text-white/85 md:block">{featured.subtitle}</p>}
            <p className="mt-2 text-[11px] text-white/80 md:mt-4 md:text-[14px]">{formatDate(featured.publishedAt, featured.locale)} · {t("minRead", { n: featured.readingTime })}</p>
          </div>
        </div>
      </article>
      <div className="tile divide-y divide-line px-5 sm:px-6">
        {secondary.slice(0, 4).map((p) => compactStory(p))}
      </div>
    </section>
  );
}

/**
 * Lead story with a list beside it. Without other stories the lead takes the full width (never an empty panel);
 * the list keeps its natural height instead of stretching to the lead's.
 */
export async function FeaturedStage({ posts, className = "", heading }: { posts: Story[]; className?: string; heading?: string }) {
  const t = await getTranslations("listing");
  const [lead, ...rest] = posts;
  if (!lead) return null;
  if (heading !== undefined) return <CategoryStage lead={lead} rest={rest} heading={heading} className={className} t={t} />;
  return <section className={`grid gap-5 lg:grid-cols-[1.33fr_1fr] ${className}`} aria-label={t("blogTitle")}>
    <article className="tile tile-link group relative p-4 sm:p-5"><Link href={postHref(lead)} locale={lead.locale as Locale} aria-label={lead.title} className="absolute inset-0 z-10 rounded-tile focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
      <div className="media aspect-video">{lead.coverImage && <FadeImage src={lead.coverImage} alt={lead.coverAlt || lead.title} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="zoom object-cover" />}</div>
      <p className="t-eyebrow mt-5">{label(lead, t)}</p><h2 className="mt-2 text-[26px] leading-tight tracking-[-.025em] text-ink [font-weight:500] sm:text-[32px]">{lead.title}</h2>
      {lead.subtitle && <p className="mt-2 line-clamp-2 text-[15px] leading-6 text-ink-soft">{lead.subtitle}</p>}<p className="mt-4 text-[14px] text-ink-soft">{formatDate(lead.publishedAt, lead.locale)} · {t("minRead", { n: lead.readingTime })}</p>
    </article>
    <div className="tile divide-y divide-line px-5 sm:px-6">{rest.slice(0,4).map((p) => <article key={p.id} className="relative flex min-h-[120px] items-center gap-4 py-4 first:pt-5 last:pb-5">
      <div className="min-w-0 flex-1"><p className="t-eyebrow">{label(p,t)}</p><h3 className="mt-1 line-clamp-2 text-[18px] leading-snug text-ink [font-weight:500]"><Link href={postHref(p)} locale={p.locale as Locale} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h3><p className="mt-2 text-[13px] text-ink-soft">{formatDate(p.publishedAt,p.locale)} · {t("minRead",{n:p.readingTime})}</p></div>
      <div className="media relative aspect-[4/3] w-24 shrink-0 sm:w-28">{p.coverImage && <FadeImage src={p.coverImage} alt={p.coverAlt || p.title} fill sizes="112px" className="object-cover" />}</div>
    </article>)}</div>
  </section>;
}

export async function ArticleRows({ posts, className = "", largeMedia = false }: { posts: Story[]; className?: string; largeMedia?: boolean }) {
  const t = await getTranslations("listing");
  return <ul className={`tile divide-y divide-line px-5 sm:px-7 ${className}`}>{posts.map((p) => <li key={p.id}><article className={`relative flex items-center py-5 sm:py-6 ${largeMedia ? "min-h-[164px] gap-5 sm:min-h-[220px] sm:gap-7" : "gap-5"}`}>
    <div className="min-w-0 flex-1"><p className="t-eyebrow">{label(p,t)} · {formatDate(p.publishedAt,p.locale)}</p><h3 className="mt-2 text-[19px] leading-snug text-ink [font-weight:500]"><Link href={postHref(p)} locale={p.locale as Locale} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h3>{p.subtitle && <p className="mt-2 line-clamp-2 max-w-3xl text-[15px] leading-6 text-ink-soft">{p.subtitle}</p>}<p className="mt-2 text-[13px] text-ink-soft">{t("minRead",{n:p.readingTime})}</p></div>
    <div className={`media relative shrink-0 ${largeMedia ? "aspect-square w-32 sm:w-48" : "aspect-[4/3] w-28 sm:w-40"}`}>{p.coverImage && <FadeImage src={p.coverImage} alt={p.coverAlt || p.title} fill sizes={largeMedia ? "(min-width: 640px) 192px, 128px" : "160px"} className="object-cover" />}</div>
  </article></li>)}</ul>;
}

/** /categories: lead story plus the admin-configured recommendation list (see Admin → Categories → Category sidebar). */
function CategoryStage({ lead, rest, heading, className, t }: { lead: Story; rest: Story[]; heading: string; className: string; t: (key: string, values?: Record<string, string | number>) => string }) {
  const hasList = rest.length > 0;
  return <section className={`grid items-start gap-5 ${hasList ? "lg:grid-cols-[1.33fr_1fr]" : ""} ${className}`} aria-label={t("blogTitle")}>
    <article className="tile tile-link group relative p-4 sm:p-5"><Link href={postHref(lead)} locale={lead.locale as Locale} aria-label={lead.title} className="absolute inset-0 z-10 rounded-tile focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
      <div className={`media ${hasList ? "aspect-video" : "aspect-video lg:aspect-[21/9]"}`}>{lead.coverImage && <FadeImage src={lead.coverImage} alt={lead.coverAlt || lead.title} fill sizes={hasList ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1200px) 1200px, 100vw"} className="zoom object-cover" />}</div>
      <p className="t-eyebrow mt-4 text-[10px] md:mt-5 md:text-[12px]">{label(lead, t)}</p><h3 className="mt-1.5 text-[20px] leading-[1.3] tracking-[-.015em] text-ink [font-weight:500] [overflow-wrap:anywhere] md:mt-2 md:text-[32px] md:leading-tight md:tracking-[-.025em]">{lead.title}</h3>
      {lead.subtitle && <p className="mt-2 hidden line-clamp-2 text-[15px] leading-6 text-ink-soft md:block">{lead.subtitle}</p>}<p className="mt-2 text-[11px] text-ink-soft md:mt-4 md:text-[14px]">{formatDate(lead.publishedAt, lead.locale)} · {t("minRead", { n: lead.readingTime })}</p>
    </article>
    {hasList && <div className="min-w-0">
      {heading.trim() && <h3 className="mb-3 text-[17px] leading-tight text-ink [font-weight:500]">{heading}</h3>}
      <ul className="tile divide-y divide-line px-4 sm:px-6">{rest.map((p) => <li key={p.id} className="group relative flex items-center gap-4 py-4 first:pt-5 last:pb-5">
        <div className="min-w-0 flex-1"><p className="truncate text-[11px] text-ink-soft md:text-[12px]">{label(p, t)}</p><h4 className="mt-1 line-clamp-2 text-[15px] leading-snug text-ink [font-weight:500] [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4 md:text-[17px]"><Link href={postHref(p)} locale={p.locale as Locale} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h4><p className="mt-1.5 text-[11px] text-ink-soft md:mt-2 md:text-[13px]">{formatDate(p.publishedAt, p.locale)} · {t("minRead", { n: p.readingTime })}</p></div>
        <div className="media relative aspect-[4/3] w-20 shrink-0 rounded-[12px] sm:w-28">{p.coverImage && <FadeImage src={p.coverImage} alt="" fill sizes="112px" loading="lazy" className="object-cover" />}</div>
      </li>)}</ul>
    </div>}
  </section>;
}
