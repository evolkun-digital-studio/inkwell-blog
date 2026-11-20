"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CircleMinus, MessageCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { LikeButton, SaveButton } from "@/components/interactions/buttons";
import { useLike } from "@/components/interactions/use-like";
import { FadeImage } from "@/components/site/fade-image";
import { formatDate } from "@/lib/utils";

export type CardPost = {
  id: string; title: string; subtitle: string | null; slug: string; coverImage: string | null; locale: string;
  likes: number; liked: boolean; publishedAt: Date | string | null; commentCount: number;
  authorName: string; authorUsername: string; pubName: string | null; pubColor: string | null;
};

const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : undefined);

/** List row (profile, saved): title, excerpt, date, quiet like / comment / save buttons and a small thumbnail. */
export function StoryCard({ post }: { post: CardPost }) {
  const t = useTranslations("feed");
  const like = useLike(post.id, post.liked, post.likes);
  const [hidden, setHidden] = useState(false);
  const href = `/@${post.authorUsername}/${post.slug}`;
  const loc = post.locale as Locale;
  if (hidden) return null;

  return (
    <article className="group border-b border-line py-7">
      <div className="flex gap-5 sm:gap-10">
        <div className="min-w-0 flex-1">
          <h3 className="text-[19px] leading-snug tracking-[-0.015em] text-ink [font-weight:500] [overflow-wrap:anywhere] sm:text-[22px]">
            <Link href={href} locale={loc} className="underline-offset-4 hover:underline">{post.title}</Link>
          </h3>
          {post.subtitle && <p className="mt-2 line-clamp-2 text-[15px] leading-6 text-ink-soft [overflow-wrap:anywhere]">{post.subtitle}</p>}
          <div className="mt-3 flex items-center gap-1 text-[14px] text-ink-soft">
            {/* the server and browser may sit in different time zones, so the formatted date may differ by a day */}
            <time dateTime={iso(post.publishedAt)} className="mr-2" suppressHydrationWarning>{formatDate(post.publishedAt, post.locale)}</time>
            <LikeButton like={like} size={18} />
            <Link href={`${href}#responses`} locale={loc} className="icon-btn" aria-label={t("comments", { n: post.commentCount })}>
              <MessageCircle size={18} strokeWidth={1.5} aria-hidden /> {post.commentCount}
            </Link>
            <span className="ml-auto flex items-center">
              <button type="button" onClick={() => setHidden(true)} title={t("showLess")} aria-label={t("showLess")} className="icon-btn hidden sm:inline-flex">
                <CircleMinus size={18} strokeWidth={1.5} aria-hidden />
              </button>
              <SaveButton postId={post.id} size={18} />
            </span>
          </div>
        </div>
        {post.coverImage && (
          <Link href={href} locale={loc} tabIndex={-1} aria-hidden className="media h-[64px] w-[88px] shrink-0 rounded-xl sm:h-[110px] sm:w-[160px] sm:rounded-media">
            <FadeImage src={post.coverImage} alt="" fill sizes="160px" className="zoom object-cover" />
          </Link>
        )}
      </div>
    </article>
  );
}

export function StorySkeleton() {
  return (
    <div className="border-b border-line py-7" aria-hidden>
      <div className="flex gap-6 sm:gap-10">
        <div className="flex-1 space-y-3"><div className="h-5 w-4/5 rounded-full bg-surface" /><div className="h-4 w-3/5 rounded-full bg-surface" /><div className="h-3 w-1/3 rounded-full bg-surface" /></div>
        <div className="h-[64px] w-[88px] rounded-xl bg-surface sm:h-[110px] sm:w-[160px]" />
      </div>
    </div>
  );
}
