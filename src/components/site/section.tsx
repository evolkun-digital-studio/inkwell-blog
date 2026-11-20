import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** 1200px content column with the site gutters. */
export function Container({ className, children, as: Tag = "div", ...rest }: React.HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "header" | "nav" }) {
  return <Tag className={cn("mx-auto w-full max-w-page px-5 sm:px-6 lg:px-8", className)} {...rest}>{children}</Tag>;
}

/** A page section with the generous vertical rhythm (py-20 mobile / py-32 desktop). */
export function Section({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return <section className={cn("mx-auto w-full max-w-page px-5 py-20 sm:px-6 md:py-32 lg:px-8", className)} {...rest}>{children}</section>;
}

/** Small, normal-case, text-soft label above a heading. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("t-eyebrow", className)}>{children}</p>;
}

/** Text link with a → that nudges 2px on hover. */
export function ArrowLink({ href, children, className, locale }: { href: string; children: React.ReactNode; className?: string; locale?: string }) {
  return (
    <Link href={href} locale={locale as Locale | undefined} className={cn("link-arrow", className)}>
      {children} <ArrowRight size={16} strokeWidth={1.5} aria-hidden />
    </Link>
  );
}

/** Left-aligned section header: eyebrow, H2 and an optional link on the right. */
export function SectionHead({ id, eyebrow, title, intro, action, className }: {
  id?: string; eyebrow?: string; title: React.ReactNode; intro?: string | null; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10", className)}>
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 id={id} className={cn("t-h2 text-ink", eyebrow && "mt-3")}>{title}</h2>
        {intro && <p className="t-body mt-4 max-w-2xl text-ink-soft">{intro}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
