"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { useHydrated } from "@/lib/use-client-value";
import { removeSaved, useSavedIds } from "@/lib/saved";
import { StoryCard, StorySkeleton, type CardPost } from "./story-card";

/** Reads saved ids from localStorage and fetches those (published) stories. */
export function SavedList() {
  const t = useTranslations("pages");
  const ids = useSavedIds();
  const [fetched, setFetched] = useState<CardPost[] | null>(null);
  const mounted = useHydrated();
  const key = ids.join(",");
  // nothing saved → nothing to fetch
  const posts = key ? fetched : [];
  // ids we have no story for yet (first load, or saved in another tab); un-saving only filters locally
  const missingKey = posts === null ? key : ids.filter((id) => !posts.some((p) => p.id === id)).join(",");

  useEffect(() => {
    if (!mounted) return;
    if (!key) return;
    if (posts !== null && !missingKey) return;
    let live = true;
    fetch(`/api/posts?ids=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .then((d: { posts: CardPost[] }) => {
        if (!live) return;
        setFetched(d.posts);
        // forget ids of stories that were deleted or unpublished
        const found = new Set(d.posts.map((p) => p.id));
        const missing = key.split(",").filter((id) => !found.has(id));
        if (missing.length) removeSaved(missing);
      })
      .catch(() => live && setFetched([]));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when unknown ids appear
  }, [mounted, missingKey]);

  if (!mounted || posts === null) return <div className="border-t border-line">{Array.from({ length: 3 }, (_, i) => <StorySkeleton key={i} />)}</div>;
  const visible = posts.filter((p) => ids.includes(p.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (!visible.length) {
    return (
      <EmptyState title={t("savedEmpty")} text={t("savedEmptyHint")}>
        <Link href="/" className="pill-primary">{t("browse")}</Link>
      </EmptyState>
    );
  }
  return <div className="border-t border-line">{visible.map((p) => <StoryCard key={p.id} post={p} />)}</div>;
}
