"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { isUnoptimized } from "@/components/site/fade-image";

type Shot = { src: string; alt: string };
const OPEN = "playsphereworld:lightbox";

/** Rounded cover image; a click opens it full size. */
export function ArticleCover({ src, alt }: { src: string; alt: string }) {
  const t = useTranslations("article");
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent<Shot>(OPEN, { detail: { src, alt } }))} aria-label={t("viewImage")}
      className="media block aspect-[3/2] w-full cursor-zoom-in rounded-tile">
      <Image src={src} alt={alt} fill priority sizes="(min-width: 1140px) 1100px, 100vw" className="object-cover" unoptimized={isUnoptimized(src)} />
    </button>
  );
}

/** Click the cover or any image in the article to see it larger; Esc, the close button or the backdrop closes it. */
export function Lightbox() {
  const t = useTranslations("article");
  const [shot, setShot] = useState<Shot | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onOpen = (e: Event) => setShot((e as CustomEvent<Shot>).detail);
    const onClick = (e: MouseEvent) => {
      const img = (e.target as HTMLElement).closest?.("[data-article-body] img") as HTMLImageElement | null;
      if (img?.src) { e.preventDefault(); setShot({ src: img.currentSrc || img.src, alt: img.alt }); }
    };
    window.addEventListener(OPEN, onOpen);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener(OPEN, onOpen); document.removeEventListener("click", onClick); };
  }, []);

  useEffect(() => {
    if (!shot) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setShot(null); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); prevFocus?.focus?.(); };
  }, [shot]);

  if (!shot) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={shot.alt || t("viewImage")}
      className="fixed inset-0 z-[80] flex cursor-zoom-out items-center justify-center bg-[#0E0E10]/90 p-4 sm:p-10" onClick={() => setShot(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- any source (uploads, svg, stock) at natural size */}
      <img src={shot.src} alt={shot.alt} className="max-h-full max-w-full rounded-media object-contain" />
      {shot.alt && <p className="pointer-events-none absolute inset-x-0 bottom-4 px-6 text-center text-[14px] text-[#D4D4D8]">{shot.alt}</p>}
      <button ref={closeRef} type="button" onClick={() => setShot(null)} aria-label={t("closeImage")}
        className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#fff]/10 text-[#fff] transition-colors duration-150 hover:bg-[#fff]/20">
        <X size={22} strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
}
