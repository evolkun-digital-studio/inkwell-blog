import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/ui/logo";
import { Newsletter } from "@/components/site/newsletter";
import { getCategories } from "@/lib/queries";
import { SITE_NAME } from "@/lib/config";

/** Newsletter panel, then a plain footer: thin top line, four link columns and a small © row. */
export async function Footer() {
  const [t, tn, locale] = await Promise.all([getTranslations("footer"), getTranslations("nav"), getLocale()]);
  const categories = (await getCategories(locale)).filter((c) => c.count > 0).slice(0, 5);

  const columns: { title: string; links: [string, string][] }[] = [
    { title: t("colRead"), links: [["/", tn("home")], ["/news", tn("news")], ["/blog", tn("blog")], ["/saved", tn("saved")]] },
    { title: t("categories"), links: [...categories.map((c): [string, string] => [`/category/${c.slug}`, c.name]), ["/categories", t("allCategories")]] },
    { title: t("colAbout"), links: [["/about", tn("about")], ["/contact", tn("contact")]] },
    { title: t("colLegal"), links: [["/privacy-policy", tn("privacyPolicy")], ["/disclaimer", tn("disclaimer")]] },
  ];

  return (
    <footer className="mt-auto">
      <Newsletter />
      <div className="border-t border-line">
        <div className="mx-auto grid max-w-page gap-10 px-5 py-12 sm:px-6 md:grid-cols-12 lg:px-8">
          <div className="md:col-span-4">
            <Logo className="-mt-3" />
            <p className="mt-2 max-w-xs text-[12px] leading-relaxed text-ink-soft">{t("aboutText")}</p>
          </div>
          <nav aria-label={t("footerNav")} className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-8">
            {columns.map((col) => (
              <div key={col.title}>
                <h2 className="text-[14px] text-ink [font-family:var(--font-sans)] [font-weight:500] [letter-spacing:0]">{col.title}</h2>
                <ul className="mt-2 space-y-0.5">
                  {col.links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} className="inline-flex min-h-7 items-center text-[12px] text-ink-soft underline-offset-4 hover:text-ink hover:underline [overflow-wrap:anywhere]">{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mx-auto max-w-page px-5 sm:px-6 lg:px-8">
          <p className="border-t border-line py-6 text-[14px] text-ink-soft">{t("rights", { year: new Date().getFullYear(), site: SITE_NAME })}</p>
        </div>
      </div>
    </footer>
  );
}
