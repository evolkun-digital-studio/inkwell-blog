"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

/** Uploads served by the API and SVGs skip the optimiser. */
export const isUnoptimized = (src: ImageProps["src"]) => typeof src === "string" && (src.endsWith(".svg") || src.startsWith("/api/"));

/**
 * next/image that fades in over 150ms once loaded (the parent `.media` box is the grey placeholder).
 * Priority images (above the fold) render at once, so they never delay the LCP.
 */
export function FadeImage({ className, priority, onLoad, unoptimized, ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return <div role="img" aria-label={typeof props.alt === "string" ? props.alt : "Image unavailable"} className={cn("absolute inset-0 bg-surface-2", className)} />;
  return (
    <Image {...props} priority={priority} unoptimized={unoptimized ?? isUnoptimized(props.src)}
      className={cn(className, !priority && "img-fade", loaded && "is-loaded")}
      onLoad={(e) => { setLoaded(true); onLoad?.(e); }} onError={() => setFailed(true)} />
  );
}
