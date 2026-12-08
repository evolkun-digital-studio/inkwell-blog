import "server-only";
import { cookies } from "next/headers";
import { VISITOR_COOKIE, VISITOR_MAX_AGE, readVisitorCookie } from "./cookie-name";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The visitor id from the request cookie, or null (pages / server components). */
export async function getVisitorId(): Promise<string | null> {
  const v = readVisitorCookie(await cookies());
  return v && UUID.test(v) ? v : null;
}

/**
 * For route handlers: returns the visitor id, creating the cookie when it is missing
 * (e.g. the first request was an API call before any page view).
 */
export async function ensureVisitorId(): Promise<string> {
  const existing = await getVisitorId();
  if (existing) return existing;
  const id = crypto.randomUUID();
  (await cookies()).set(VISITOR_COOKIE, id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: VISITOR_MAX_AGE,
  });
  return id;
}
