export type PageKey = "about" | "privacy-policy" | "disclaimer" | "contact-info";
export const PAGE_LABEL: Record<PageKey, string> = { about: "About", "privacy-policy": "Privacy policy", disclaimer: "Disclaimer", "contact-info": "Contact info" };
/** Public path of each editable page (contact-info is shown on /contact). */
export const PAGE_PATH: Record<PageKey, string> = { about: "/about", "privacy-policy": "/privacy-policy", disclaimer: "/disclaimer", "contact-info": "/contact" };
