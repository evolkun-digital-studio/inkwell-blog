export const SESSION_COOKIE = "inkwell_session";
/** Anonymous visitor id (random UUID, httpOnly) set by middleware on the first visit; used for likes and highlights. */
export const VISITOR_COOKIE = "inkwell_vid";
export const VISITOR_MAX_AGE = 60 * 60 * 24 * 365 * 2; // 2 years
