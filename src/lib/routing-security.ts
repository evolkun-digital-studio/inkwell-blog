const REMOVED = /^\/(?:studio|dashboard)(?:\/|$)/;
const LOCALE_ROUTES = new Set(["search", "saved", "news", "blog", "category", "categories", "about", "contact", "privacy-policy", "disclaimer"]);

/** Only local admin destinations are accepted after login. */
export function safeAdminRedirect(value?: string) {
  return value && /^\/admin(?:\/|\?|$)/.test(value) && !value.startsWith("/admin/login") ? value : "/admin";
}

/** Converts the former /locale/@author/slug article route to its canonical URL. */
export function legacyArticleRedirect(pathname: string) {
  const match = /^\/(en|nl|fr|ar|pt)\/(?:@|%40)[^/]+\/([^/]+)\/?$/i.exec(pathname);
  return match ? `/${match[1].toLowerCase()}/blog/${match[2]}` : null;
}

export function classifySpecialPath(pathname: string): 404 | 410 | null {
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  if (REMOVED.test(pathname)) return 410;
  const match = /^\/(?:en|nl|fr|ar|pt)\/([^/]+)/.exec(pathname);
  if (!match) return null;
  const segment = match[1];
  if (segment === "studio" || segment === "dashboard") return 410;
  if (LOCALE_ROUTES.has(segment) || segment.startsWith("@") || segment.toLowerCase().startsWith("%40")) return null;
  return 404;
}
