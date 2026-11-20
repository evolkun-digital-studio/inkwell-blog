import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type Crumb = { name: string; href?: string };

/** Visible breadcrumb trail (the JSON-LD BreadcrumbList is rendered by the page). */
export async function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const t = await getTranslations("article");
  return (
    <nav aria-label={t("breadcrumb")} className={cn("text-[14px] text-ink-soft", className)}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((c, i) => (
          <li key={i} className="flex min-w-0 items-center gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {c.href ? <Link href={c.href} className="hover:text-ink hover:underline hover:underline-offset-4">{c.name}</Link>
              : <span aria-current="page" className="line-clamp-1 [overflow-wrap:anywhere]">{c.name}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Plain, left-aligned page header: breadcrumbs, eyebrow, big H1, one line of intro. Nothing decorative. */
export function PageHeader({ eyebrow, title, intro, crumbs, children, media }: {
  eyebrow?: string; title: React.ReactNode; intro?: string | null; crumbs?: React.ReactNode; children?: React.ReactNode; media?: React.ReactNode;
}) {
  return (
    <header className="mx-auto w-full max-w-page px-5 pb-12 pt-10 sm:px-6 md:pb-16 md:pt-16 lg:px-8">
      {crumbs}
      {media && <div className="mt-10">{media}</div>}
      <div className={cn("max-w-4xl", media ? "mt-6" : "mt-10 md:mt-14")}>
        {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
        <h1 className={cn("t-h1 text-ink", eyebrow && "mt-3")}>{title}</h1>
        {intro && <p className="t-body mt-5 max-w-2xl text-ink-soft [overflow-wrap:anywhere]">{intro}</p>}
      </div>
      {children}
    </header>
  );
}
