import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { iconFor } from "@/lib/category-icons";
import type { CategoryView } from "@/lib/queries";
import { FadeImage } from "@/components/site/fade-image";

/** Category tile: surface card with the cover (or a plain line icon), name, short description and story count. */
export async function CategoryTile({ category: c }: { category: CategoryView }) {
  const t = await getTranslations("listing");
  const Icon = iconFor(c.icon);
  return (
    <article className="tile tile-link group relative flex h-full flex-col p-3">
      <div className="media flex aspect-[16/9] items-center justify-center">
        {c.coverImage
          ? <FadeImage src={c.coverImage} alt={c.coverAlt || c.name} fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="zoom object-cover" />
          : <Icon size={32} strokeWidth={1.5} className="text-ink-soft" aria-hidden />}
      </div>
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4 sm:px-3">
        <h2 className="t-h3 text-ink [font-family:var(--font-sans)]">
          <Link href={`/category/${c.slug}`} className="after:absolute after:inset-0 after:rounded-tile after:content-['']">{c.name}</Link>
        </h2>
        {c.description && <p className="mt-2 line-clamp-2 text-[15px] leading-6 text-ink-soft [overflow-wrap:anywhere]">{c.description}</p>}
        <p className="mt-auto pt-4 text-[14px] text-ink-soft">{t("postCount", { n: c.count })}</p>
      </div>
    </article>
  );
}
