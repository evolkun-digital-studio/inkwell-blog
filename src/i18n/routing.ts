import { defineRouting } from "next-intl/routing";

export const locales = ["en", "nl", "fr"] as const;
export type Locale = (typeof locales)[number];

export const routing = defineRouting({ locales, defaultLocale: "en", localePrefix: "always" });

export const languageNames: Record<Locale, string> = { en: "English", nl: "Nederlands", fr: "Français" };
