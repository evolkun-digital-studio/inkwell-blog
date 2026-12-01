"use client";

import { useEffect, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";

export type Chip = { key: string; href: string; label: string; active: boolean };

/**
 * Category chips that swap the list below without a page reload: the chip turns active at once, the new list is
 * fetched as a client-side navigation, and a skeleton appears only if that takes longer than 300ms.
 * Each chip is a real link, so it still works without JS and can be opened in a new tab.
 */
export function FilterChips({ label, chips, skeleton, children }: { label: string; chips: Chip[]; skeleton: React.ReactNode; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [chosen, setChosen] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  // navigation finished → back to the server's active chip
  const [wasPending, setWasPending] = useState(pending);
  if (wasPending !== pending) {
    setWasPending(pending);
    if (!pending) { setSlow(false); setChosen(null); }
  }

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => setSlow(true), 300);
    return () => clearTimeout(id);
  }, [pending]);

  const onClick = (e: React.MouseEvent<HTMLAnchorElement>, chip: Chip) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // let the browser open new tabs
    e.preventDefault();
    if (chip.active && !chosen) return;
    setChosen(chip.key);
    startTransition(() => router.push(chip.href, { scroll: false }));
  };

  const isOn = (c: Chip) => (chosen ? chosen === c.key : c.active);
  return (
    <>
      <nav aria-label={label} className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <ul className="flex gap-2 pb-1 sm:flex-wrap">
          {chips.map((c) => (
            <li key={c.key} className="shrink-0">
              <Link href={c.href} scroll={false} onClick={(e) => onClick(e, c)} className="chip" aria-current={isOn(c) ? "page" : undefined}>{c.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <div aria-busy={pending || undefined} aria-live="polite">{slow ? skeleton : children}</div>
    </>
  );
}
