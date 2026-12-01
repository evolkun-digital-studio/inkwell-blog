"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { FeedPostJSON } from "@/lib/queries";
import { FadeImage } from "@/components/site/fade-image";
import { formatDate } from "@/lib/utils";

export type HeroSlide = FeedPostJSON;

export function HeroSlideshow({ slides, interval = 5000, autoplay = true, className = "" }: { slides: HeroSlide[]; interval?: number; autoplay?: boolean; className?: string }) {
  const t = useTranslations("home");
  const tf = useTranslations("feed");
  const items = useMemo(() => slides.filter((p) => p.coverImage).slice(0, 5), [slides]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update(); media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  useEffect(() => {
    if (!autoplay || paused || reducedMotion || items.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), Math.max(3000, interval));
    return () => window.clearInterval(timer);
  }, [autoplay, paused, reducedMotion, interval, items.length]);
  if (!items.length) return null;
  const active = items[index % items.length];
  const next = items[(index + 1) % items.length];
  const go = (direction: number) => setIndex((value) => (value + direction + items.length) % items.length);
  return (
    <article className={`group relative mx-auto mt-3 w-full max-w-[1100px] touch-pan-y order-1 md:mt-14 md:order-none ${className}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; setPaused(true); }}
      onTouchEnd={(event) => { const start = touchStart.current; const end = event.changedTouches[0]?.clientX ?? start; if (start !== null && end !== null && Math.abs(end - start) > 40) go(end < start ? 1 : -1); touchStart.current = null; window.setTimeout(() => setPaused(false), 250); }}
      aria-roledescription="carousel" aria-label={t("featuredArticle")}>
      <div className="media relative h-[220px] overflow-hidden rounded-tile bg-surface-2 min-[390px]:h-[240px] min-[480px]:h-[260px] md:aspect-[2/1] md:h-auto lg:aspect-[2.25/1]">
        {items.map((item, itemIndex) => item.coverImage && <FadeImage key={item.id} src={item.coverImage} alt={item.coverAlt || item.title} fill priority={itemIndex === 0} sizes="(min-width: 1100px) 1100px, 100vw" className={`object-cover transition-opacity ease-in-out ${reducedMotion ? "duration-0" : "duration-900"} ${item.id === active.id ? "!opacity-100" : "pointer-events-none !opacity-0"}`} />)}
        <div className="absolute inset-0 z-10 flex items-end bg-gradient-to-t from-black/70 via-black/15 via-45% to-transparent p-4 text-white min-[400px]:p-5 md:from-black/80 md:via-black/30 md:via-50% md:p-8" aria-live="polite">
          <div className="min-w-0 max-w-3xl">
            <p className="t-eyebrow text-[10px] leading-tight text-white/80 md:text-[13px]">{active.categoryName ?? active.contentType}</p>
            <h2 className="mt-1.5 line-clamp-2 text-[20px] leading-[1.3] tracking-[-0.015em] [font-weight:500] [overflow-wrap:anywhere] md:mt-2 md:text-[34px] md:leading-[1.2] md:tracking-[-0.02em]"><Link href={`/@${active.authorUsername}/${active.slug}`} locale={active.locale as Locale} className="after:absolute after:inset-0 after:rounded-tile after:content-['']">{active.title}</Link></h2>
            <p className="t-eyebrow mt-2 text-[11px] leading-tight text-white/75 md:mt-4 md:text-[13px]"><time dateTime={active.publishedAt ?? undefined}>{formatDate(active.publishedAt, active.locale)}</time> · {tf("minRead", { n: active.readingTime })}</p>
          </div>
        </div>
        {next.coverImage && next.id !== active.id && <link rel="preload" as="image" href={next.coverImage} />}
      </div>
      <nav className="mt-4 flex justify-center gap-2" aria-label={t("featuredArticles")}>
        {items.map((item, itemIndex) => <button key={item.id} type="button" onClick={() => { setIndex(itemIndex); setPaused(true); window.setTimeout(() => setPaused(false), 1000); }} aria-label={t("showFeaturedArticle", { n: itemIndex + 1 })} aria-current={item.id === active.id ? "true" : undefined} className={`h-2 rounded-full transition-all duration-300 ${item.id === active.id ? "w-7 bg-ink" : "w-2 bg-ink/25 hover:bg-ink/50"}`} />)}
      </nav>
      <div key={active.id} className="hidden" aria-hidden="true">
        <div className="min-w-0 md:col-span-9">
          <p className="t-eyebrow text-ink-soft">{active.categoryName ?? active.contentType}</p>
          <h2 className="mt-2 line-clamp-2 text-[26px] leading-[1.15] tracking-[-0.025em] text-ink [font-weight:500] [overflow-wrap:anywhere] md:text-[34px]"><Link href={`/@${active.authorUsername}/${active.slug}`} locale={active.locale as Locale} className="after:absolute after:inset-0 after:rounded-tile after:content-[''] hover:underline">{active.title}</Link></h2>
          {active.subtitle && <p className="t-body mt-3 line-clamp-2 max-w-2xl text-ink-soft [overflow-wrap:anywhere]">{active.subtitle}</p>}
        </div>
        <p className="t-eyebrow text-left md:col-span-3 md:pt-2 md:text-right"><time dateTime={active.publishedAt ?? undefined}>{formatDate(active.publishedAt, active.locale)}</time> · {tf("minRead", { n: active.readingTime })}</p>
      </div>
    </article>
  );
}
