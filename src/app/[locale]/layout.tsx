import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SITE, SITE_NAME, SITE_URL } from "@/lib/config";
import { graph, newsMediaOrganization, webSite } from "@/lib/schema";
import { JsonLd } from "@/components/seo/json-ld";
import { SmoothScroll } from "@/components/site/smooth-scroll";
import { ToastProvider } from "@/components/ui/toast";
import { THEME_SCRIPT } from "@/components/ui/theme-toggle";
import "@fontsource/inter/300.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/300-italic.css";
import "@fontsource/inter/400-italic.css";
import "../globals.css";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
    description: t("metaDescription"),
    openGraph: { siteName: SITE_NAME, locale, type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#FFFFFF" }, { media: "(prefers-color-scheme: dark)", color: "#0E0E10" }],
};

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "home" });
  return (
    // the theme script sets `dark` and `js` on <html> before paint, so React must not complain about the class
    <html lang={locale} dir="ltr" className="site" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <JsonLd data={graph(newsMediaOrganization({ ...SITE, description: t("metaDescription") }), webSite(SITE, locale))} />
      </head>
      <body>
        <NextIntlClientProvider>
          <ToastProvider><SmoothScroll>{children}</SmoothScroll></ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
