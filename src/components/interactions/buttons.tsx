"use client";

import { useTranslations } from "next-intl";
import { Bookmark, Heart } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { toggleSaved, useIsSaved } from "@/lib/saved";
import { cn, formatCount } from "@/lib/utils";
import type { LikeState } from "./use-like";

/** Quiet icon button: the heart fills at once and the count updates optimistically. */
export function LikeButton({ like, size = 20, showCount = true, className }: { like: LikeState; size?: number; showCount?: boolean; className?: string }) {
  const t = useTranslations("article");
  return (
    <button type="button" onClick={like.toggle} aria-pressed={like.liked} aria-label={like.liked ? t("liked") : t("like")} title={like.liked ? t("liked") : t("like")}
      className={cn("icon-btn", className)}>
      <Heart size={size} strokeWidth={1.5} aria-hidden className={cn(like.liked && "fill-current text-ink")} />
      {showCount && <span className="tabular-nums">{formatCount(like.count)}</span>}
    </button>
  );
}

/** Bookmark that fills at once, with a small toast linking to Saved. */
export function SaveButton({ postId, size = 20, className }: { postId: string; size?: number; className?: string }) {
  const t = useTranslations("feed");
  const toast = useToast();
  const saved = useIsSaved(postId);
  const onClick = () => {
    const now = toggleSaved(postId);
    if (now) toast(t("savedToast"), { action: { label: t("savedLink"), href: "/saved" } });
    else toast(t("unsavedToast"));
  };
  return (
    <button type="button" onClick={onClick} aria-pressed={saved} aria-label={saved ? t("unsave") : t("save")} title={saved ? t("unsave") : t("save")}
      className={cn("icon-btn", className)}>
      <Bookmark size={size} strokeWidth={1.5} aria-hidden className={cn(saved && "fill-current text-ink")} />
    </button>
  );
}
