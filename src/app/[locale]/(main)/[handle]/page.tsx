import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { StoryCard } from "@/components/feed/story-card";
import { isStaff } from "@/lib/auth";
import { getAuthorPosts, getUserByUsername } from "@/lib/queries";
import { getVisitorId } from "@/lib/visitor";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string; handle: string }> }) {
  const { locale, handle } = await params;
  setRequestLocale(locale);
  const h = decodeURIComponent(handle);
  if (!h.startsWith("@")) notFound();
  const author = await getUserByUsername(h.slice(1));
  // Only writers (admins / sub-admins) have public profiles.
  if (!author || !isStaff(author)) notFound();
  const t = await getTranslations("feed");
  const list = await getAuthorPosts(author.id, locale, await getVisitorId());

  return (
    <div className="mx-auto w-full max-w-page px-5 pb-20 pt-10 sm:px-6 md:pb-32 md:pt-16 lg:px-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <Avatar name={author.name} size={72} />
        <div className="min-w-0">
          <h1 className="t-h1 text-ink">{author.name}</h1>
          <p className="mt-2 text-[15px] text-ink-soft">{t("storyCount", { n: list.length })}</p>
        </div>
      </header>
      {author.bio && <p className="t-body mt-6 max-w-2xl text-ink-soft [overflow-wrap:anywhere]">{author.bio}</p>}
      <section aria-labelledby="stories-title" className="mt-14 max-w-reading">
        <h2 id="stories-title" className="border-b border-line pb-4 text-[15px] text-ink [font-family:var(--font-sans)] [font-weight:500] [letter-spacing:0]">{t("stories")}</h2>
        {list.length ? list.map((p) => <StoryCard key={p.id} post={p} />) : <EmptyState className="mt-8" title={t("emptyTitle")} text={t("empty")} />}
      </section>
    </div>
  );
}
