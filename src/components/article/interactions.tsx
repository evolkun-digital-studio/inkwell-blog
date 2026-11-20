"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";
import { useLike, type LikeState } from "@/components/interactions/use-like";

type Ctx = {
  postId: string; comments: number; like: LikeState;
  playing: boolean; toggleListen: () => void; share: () => void; copyLink: () => void;
};
const ArticleCtx = createContext<Ctx | null>(null);

const SPEECH_LANG: Record<string, string> = { en: "en-US", nl: "nl-NL", fr: "fr-FR" };

/** One shared state for every action bar on the article page (top, bottom, floating, mobile) and the cover double-tap. */
export function ArticleInteractions({ postId, likes, liked, comments, locale, children }: {
  postId: string; likes: number; liked: boolean; comments: number; locale: string; children: React.ReactNode;
}) {
  const t = useTranslations("article");
  const toast = useToast();
  const like = useLike(postId, liked, likes);
  const [playing, setPlaying] = useState(false);

  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);

  const toggleListen = useCallback(() => {
    const synth = window.speechSynthesis;
    if (!synth) { toast(t("listenUnsupported"), { tone: "error" }); return; }
    if (playing) { synth.cancel(); setPlaying(false); return; }
    const text = document.querySelector("[data-article-body]")?.textContent ?? "";
    const title = document.querySelector("h1")?.textContent ?? "";
    const u = new SpeechSynthesisUtterance(`${title}. ${text}`);
    u.lang = SPEECH_LANG[locale] ?? "en-US";
    u.onend = () => setPlaying(false);
    u.onerror = () => setPlaying(false);
    synth.cancel();
    synth.speak(u);
    setPlaying(true);
  }, [playing, locale, t, toast]);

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

  return <ArticleCtx.Provider value={{ postId, comments, like, playing, toggleListen, share, copyLink }}>{children}</ArticleCtx.Provider>;
}

export function useArticle() {
  const c = useContext(ArticleCtx);
  if (!c) throw new Error("useArticle must be used inside <ArticleInteractions>");
  return c;
}
