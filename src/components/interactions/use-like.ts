"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";

/**
 * Optimistic anonymous like (the visitor cookie identifies the browser).
 */
export function useLike(postId: string, initialLiked: boolean, initialCount: number) {
  const t = useTranslations("article");
  const toast = useToast();
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const busy = useRef(false);
  const state = useRef({ liked: initialLiked, count: initialCount });

  const send = useCallback(async (want: boolean) => {
    if (busy.current || state.current.liked === want) return;
    busy.current = true;
    const before = { ...state.current };
    state.current = { liked: want, count: Math.max(0, before.count + (want ? 1 : -1)) };
    setLiked(want); setCount(state.current.count);
    try {
      const r = await fetch(`/api/posts/${postId}/like`, { method: "POST" });
      if (!r.ok) throw new Error(String(r.status));
      const d: { liked: boolean; likes: number } = await r.json();
      state.current = { liked: d.liked, count: d.likes };
      setLiked(d.liked); setCount(d.likes);
    } catch (e) {
      state.current = before;
      setLiked(before.liked); setCount(before.count);
      toast((e as Error).message === "429" ? t("likeRateLimited") : t("likeError"), { tone: "error" });
    } finally {
      busy.current = false;
    }
  }, [postId, t, toast]);

  const toggle = useCallback(() => send(!state.current.liked), [send]);

  return { liked, count, toggle };
}

export type LikeState = ReturnType<typeof useLike>;
