import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeedPost } from "@/lib/queries";
import { FadeImage } from "@/components/site/fade-image";
import { formatDate } from "@/lib/utils";
import { postHref } from "./cards";

type Story = Pick<FeedPost, "id"|"title"|"subtitle"|"slug"|"coverImage"|"coverAlt"|"locale"|"readingTime"|"publishedAt"|"authorName"|"authorUsername"|"categoryName"|"contentType">;
const label = (p: Story, t: (key: string) => string) => p.categoryName || t(`contentType_${p.contentType}`);

export async function FeaturedShowcase({ posts, ariaLabel }: { posts: Story[]; ariaLabel?: string }) {
  const t = await getTranslations("listing");
  const [featured, ...secondary] = posts;
  if (!featured) return null;
  return (
    <section aria-label={ariaLabel ?? t("blogTitle")} className="grid items-stretch gap-5 lg:grid-cols-[1.33fr_1fr]">
      <article className="tile tile-link group relative h-full min-h-[420px] overflow-hidden sm:min-h-[480px] lg:min-h-0">
        <Link href={postHref(featured)} locale={featured.locale as Locale} aria-label={featured.title} className="absolute inset-0 z-10 rounded-tile focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" />
        <div className="media relative h-full min-h-[420px] overflow-hidden sm:min-h-[480px] lg:min-h-0">
          {featured.coverImage && <FadeImage src={featured.coverImage} alt={featured.coverAlt || featured.title} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover object-center" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 z-[1] p-5 text-left text-white sm:p-8">
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-white/80">{label(featured, t)}</p>
            <h2 className="mt-2 max-w-2xl text-[32px] leading-tight tracking-[-.025em] [font-weight:500]">{featured.title}</h2>
            {featured.subtitle && <p className="mt-2 line-clamp-2 max-w-xl text-[15px] leading-6 text-white/85">{featured.subtitle}</p>}
            <p className="mt-4 text-[14px] text-white/80">{formatDate(featured.publishedAt, featured.locale)} Â· {t("minRead", { n: featured.readingTime })}</p>
          </div>
        </div>
      </article>
      <div className="tile divide-y divide-line px-5 sm:px-6">
        {secondary.slice(0, 4).map((p) => (
          <article key={p.id} className="relative flex min-h-[130px] items-center gap-4 py-4 first:pt-5 last:pb-5">
            <div className="min-w-0 flex-1">
              <p className="t-eyebrow">{label(p, t)}</p>
              <h3 className="mt-1 line-clamp-2 text-[18px] leading-snug text-ink [font-weight:500]">
                <Link href={postHref(p)} locale={p.locale as Locale} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link>
              </h3>
              <p className="mt-2 text-[13px] text-ink-soft">{formatDate(p.publishedAt, p.locale)} Â· {t("minRead", { n: p.readingTime })}</p>
            </div>
            <div className="media relative aspect-[4/3] w-24 shrink-0 sm:w-28">
              {p.coverImage && <FadeImage src={p.coverImage} alt={p.coverAlt || p.title} fill sizes="112px" className="object-cover" />}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export async function FeaturedStage({ posts, className = "" }: { posts: Story[]; className?: string }) {
  const t = await getTranslations("listing");
  const [lead, ...rest] = posts;
  if (!lead) return null;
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

export async function ArticleRows({ posts, className = "" }: { posts: Story[]; className?: string }) {
  const t = await getTranslations("listing");
  return <ul className={`tile divide-y divide-line px-5 sm:px-7 ${className}`}>{posts.map((p) => <li key={p.id}><article className="relative flex items-center gap-5 py-5 sm:py-6">
    <div className="min-w-0 flex-1"><p className="t-eyebrow">{label(p,t)} · {formatDate(p.publishedAt,p.locale)}</p><h3 className="mt-2 text-[19px] leading-snug text-ink [font-weight:500]"><Link href={postHref(p)} locale={p.locale as Locale} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h3>{p.subtitle && <p className="mt-2 line-clamp-2 max-w-3xl text-[15px] leading-6 text-ink-soft">{p.subtitle}</p>}<p className="mt-2 text-[13px] text-ink-soft">{t("minRead",{n:p.readingTime})}</p></div>
    <div className="media relative aspect-[4/3] w-28 shrink-0 sm:w-40">{p.coverImage && <FadeImage src={p.coverImage} alt={p.coverAlt || p.title} fill sizes="160px" className="object-cover" />}</div>
  </article></li>)}</ul>;
}
