export const SESSION_COOKIE = "playsphereworld_session";
/** Anonymous visitor id (random UUID, httpOnly) set by middleware on the first visit; used for likes and highlights. */
export const VISITOR_COOKIE = "playsphereworld_vid";
export const VISITOR_MAX_AGE = 60 * 60 * 24 * 365 * 2; // 2 years
export const SESSION_DAYS = 30;

/**
 * Cookie names used before the PlaySphereWorld rename. They are still read as a fallback, and the
 * middleware copies them to the new names on the next visit, so nobody is signed out and visitors
 * keep their id (likes, highlights). Safe to delete 30 days after the rename has been deployed
 * (session lifetime) — visitor ids that have not been upgraded by then simply get a new id.
 */
export const LEGACY_SESSION_COOKIE = "inkwell_session";
export const LEGACY_VISITOR_COOKIE = "inkwell_vid";

type CookieReader = { get(name: string): { value: string } | undefined };

/** The session token from the new cookie, falling back to the pre-rename cookie. */
export const readSessionToken = (jar: CookieReader) => jar.get(SESSION_COOKIE)?.value || jar.get(LEGACY_SESSION_COOKIE)?.value || undefined;

/** The raw visitor id from the new cookie, falling back to the pre-rename cookie. */
export const readVisitorCookie = (jar: CookieReader) => jar.get(VISITOR_COOKIE)?.value || jar.get(LEGACY_VISITOR_COOKIE)?.value || undefined;
