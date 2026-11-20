import type { Localized } from "@/db/schema";

/** Picks the text for a language, falling back to English, then to any filled-in language. */
export function pick(v: Partial<Localized> | null | undefined, locale: string): string {
  if (!v) return "";
  return (v as Record<string, string>)[locale] || v.en || v.nl || v.fr || "";
}

export const emptyLocalized = (): Localized => ({ en: "", nl: "", fr: "" });
