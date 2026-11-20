"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { TocItem } from "@/lib/toc";
import { cn } from "@/lib/utils";

/** "On this page" in the left margin (≥1280px): a plain text list, the section you are reading in text colour. */
export function TableOfContents({ items }: { items: TocItem[] }) {
  const t = useTranslations("article");
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const visible = new Map<string, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target.id, e.isIntersecting);
      const first = els.find((el) => visible.get(el.id));
      if (first) { setActive(first.id); return; }
      // nothing in the band: the active section is the last heading above it
      const above = els.filter((el) => el.getBoundingClientRect().top < 120);
      if (above.length) setActive(above[above.length - 1].id);
    }, { rootMargin: "-80px 0px -65% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav aria-label={t("contents")} className="text-[14px]">
      <p className="mb-3 text-ink [font-weight:500]">{t("contents")}</p>
      <ul className="space-y-0.5">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined} onClick={() => setActive(i.id)}
              className={cn("block py-1.5 leading-snug transition-colors duration-150 [overflow-wrap:anywhere] hover:text-ink", i.level === 3 && "pl-4",
                active === i.id ? "text-ink" : "text-ink-soft")}>
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
