import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { LEGACY_SESSION_COOKIE, LEGACY_VISITOR_COOKIE, SESSION_COOKIE, SESSION_DAYS, VISITOR_COOKIE, VISITOR_MAX_AGE, readSessionToken } from "./lib/cookie-name";
import { classifySpecialPath, legacyArticleRedirect } from "./lib/routing-security";

const intl = createMiddleware(routing);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const canonicalArticle = legacyArticleRedirect(pathname);
  if (canonicalArticle) {
    const url = req.nextUrl.clone();
    url.pathname = canonicalArticle;
    return NextResponse.redirect(url, 308);
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname !== "/admin/login" && !readSessionToken(req.cookies)) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    const response = NextResponse.next();
    // Pre-rename session: re-issue it under the new name (same token, so the DB session is unchanged).
    const legacySession = req.cookies.get(LEGACY_SESSION_COOKIE)?.value;
    if (legacySession) {
      if (!req.cookies.get(SESSION_COOKIE)) {
        response.cookies.set(SESSION_COOKIE, legacySession, {
          httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_DAYS * 86400, priority: "high",
        });
      }
      response.cookies.delete(LEGACY_SESSION_COOKIE);
    }
    return response;
  }

  const terminal = classifySpecialPath(pathname);
  if (terminal === 410) return new NextResponse("Gone", { status: 410, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });

  const response = intl(req);
  const legacyVisitor = req.cookies.get(LEGACY_VISITOR_COOKIE)?.value;
  if (!req.cookies.get(VISITOR_COOKIE)) {
    // Keep the pre-rename visitor id so likes and highlights stay attached to the same visitor.
    const id = legacyVisitor && UUID.test(legacyVisitor) ? legacyVisitor : crypto.randomUUID();
    response.cookies.set(VISITOR_COOKIE, id, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: VISITOR_MAX_AGE,
    });
  }
  if (legacyVisitor) response.cookies.delete(LEGACY_VISITOR_COOKIE);
  return response;
}

export const config = { matcher: ["/((?!api|_next|_vercel|seed|.*\\..*).*)"] };
