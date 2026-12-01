import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { SESSION_COOKIE, VISITOR_COOKIE, VISITOR_MAX_AGE } from "./lib/cookie-name";

const intl = createMiddleware(routing);

/** Old admin locations that must not exist any more (/studio, /dashboard). */
const GONE = /^\/(?:studio|dashboard)(?:\/|$)/;
/** Public routes directly under /{locale}/; anything else there must be an @handle (profile / article). */
const LOCALE_ROUTES = new Set(["search", "saved", "news", "blog", "category", "categories", "about", "contact", "privacy-policy", "disclaimer"]);

/** True for /en/admin, /nl/studio, /fr/login … (removed pages and unknown sections → real 404, not a soft one). */
function unknownLocalePath(pathname: string) {
  const m = /^\/(?:en|nl|fr|ar|pt)\/([^/]+)/.exec(pathname);
  if (!m) return false;
  const seg = m[1];
  return !LOCALE_ROUTES.has(seg) && !seg.startsWith("@") && !seg.toLowerCase().startsWith("%40");
}

export default function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // ── Admin panel: English-only, never through next-intl, needs a session (role is checked in admin/layout.tsx).
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const headers = new Headers(req.headers);
    headers.set("x-pathname", pathname);
    if (pathname !== "/admin/login" && !req.cookies.get(SESSION_COOKIE)) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request: { headers } });
  }

  // Rewrite to a path whose [locale] segment is invalid → the locale layout calls notFound() → real 404 status.
  if (GONE.test(pathname) || unknownLocalePath(pathname)) return NextResponse.rewrite(new URL("/_gone", req.url));

  const res = intl(req);
  if (!req.cookies.get(VISITOR_COOKIE)) {
    res.cookies.set(VISITOR_COOKIE, crypto.randomUUID(), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: VISITOR_MAX_AGE,
    });
  }
  return res;
}

export const config = { matcher: ["/((?!api|_next|_vercel|seed|.*\\..*).*)"] };
