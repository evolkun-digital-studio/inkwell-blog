"use client";

import { useTranslations } from "next-intl";
import { CirclePause, CirclePlay, Link2, MessageCircle, Share } from "lucide-react";
import { LikeButton, SaveButton } from "@/components/interactions/buttons";
import { cn } from "@/lib/utils";
import { useArticle } from "./interactions";

/** Like · responses · save · listen · share · copy link, as quiet icon buttons. */
export function ArticleActions({ className }: { className?: string }) {
  const t = useTranslations("article");
  const a = useArticle();
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 border-y border-line py-2", className)}>
      <div className="-ml-2.5 flex items-center gap-1">
        <LikeButton like={a.like} />
        <a href="#responses" className="icon-btn" aria-label={t("responses", { n: a.comments })} title={t("responses", { n: a.comments })}>
          <MessageCircle size={20} strokeWidth={1.5} aria-hidden /> <span className="tabular-nums">{a.comments}</span>
        </a>
      </div>
      <div className="-mr-2.5 flex items-center gap-1">
        <SaveButton postId={a.postId} />
        <button type="button" onClick={a.toggleListen} aria-label={a.playing ? t("stopListening") : t("listen")} title={a.playing ? t("stopListening") : t("listen")} aria-pressed={a.playing} className="icon-btn">
          {a.playing ? <CirclePause size={20} strokeWidth={1.5} aria-hidden /> : <CirclePlay size={20} strokeWidth={1.5} aria-hidden />}
        </button>
        <button type="button" onClick={a.share} aria-label={t("share")} title={t("share")} className="icon-btn"><Share size={20} strokeWidth={1.5} aria-hidden /></button>
        <button type="button" onClick={a.copyLink} aria-label={t("copyLink")} title={t("copyLink")} className="icon-btn"><Link2 size={20} strokeWidth={1.5} aria-hidden /></button>
      </div>
    </div>
  );
}
