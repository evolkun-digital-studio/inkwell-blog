import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { SESSION_COOKIE, VISITOR_COOKIE, VISITOR_MAX_AGE } from "./lib/cookie-name";
import { classifySpecialPath } from "./lib/routing-security";

const intl = createMiddleware(routing);

export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname !== "/admin/login" && !req.cookies.get(SESSION_COOKIE)) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const terminal = classifySpecialPath(pathname);
  if (terminal) return new NextResponse(terminal === 410 ? "Gone" : "Not found", { status: terminal, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });

  const response = intl(req);
  if (!req.cookies.get(VISITOR_COOKIE)) {
    response.cookies.set(VISITOR_COOKIE, crypto.randomUUID(), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: VISITOR_MAX_AGE,
    });
  }
  return response;
}

export const config = { matcher: ["/((?!api|_next|_vercel|seed|.*\\..*).*)"] };
