"use client";

import { createContext, useCallback, useContext, useState, type Dispatch, type SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";
import { useLike, type LikeState } from "@/components/interactions/use-like";

type Ctx = {
  postId: string; comments: number; setComments: Dispatch<SetStateAction<number>>; like: LikeState;
  share: () => void; copyLink: () => void;
};
const ArticleCtx = createContext<Ctx | null>(null);

/** Shared interactions for the article actions. */
export function ArticleInteractions({ postId, likes, liked, comments, children }: {
  postId: string; likes: number; liked: boolean; comments: number; children: React.ReactNode;
}) {
  const t = useTranslations("article");
  const toast = useToast();
  const like = useLike(postId, liked, likes);
  const [commentCount, setCommentCount] = useState(comments);

  const copyLink = useCallback(async () => {
    const url = window.location.href.split("#")[0];
    try { await navigator.clipboard.writeText(url); toast(t("copied")); }
    catch { toast(t("copyError"), { tone: "error" }); }
  }, [t, toast]);

  const share = useCallback(async () => {
    // native share sheet on phones, copy link everywhere else
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ url: window.location.href.split("#")[0], title: document.title }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    copyLink();
  }, [copyLink]);

  return <ArticleCtx.Provider value={{ postId, comments: commentCount, setComments: setCommentCount, like, share, copyLink }}>{children}</ArticleCtx.Provider>;
}

export function useArticle() {
  const c = useContext(ArticleCtx);
  if (!c) throw new Error("useArticle must be used inside <ArticleInteractions>");
  return c;
}
