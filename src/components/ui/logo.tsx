import { useTranslations } from "next-intl";
import { SITE_NAME } from "@/lib/config";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo-mark";

export { LogoMark };

/** Text-only wordmark (the public site). The admin keeps using LogoMark. */
export function Logo({ className }: { className?: string }) {
  const t = useTranslations("nav");
  return (
    <Link href="/" className={cn("inline-flex min-h-11 items-center rounded-full text-[20px] leading-none tracking-[-0.03em] text-ink [font-weight:500]", className)}
      aria-label={t("homeLabel", { site: SITE_NAME })}>
      {SITE_NAME.toLowerCase()}
    </Link>
  );
}
