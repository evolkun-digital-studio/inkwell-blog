import { isIP } from "node:net";

type Env = Record<string, string | undefined>;
const ALLOWED_PROXY_HEADERS = new Set(["cf-connecting-ip", "x-real-ip", "x-forwarded-for"]);

export function clientIdentity(req: Request, env: Env = process.env) {
  if (env.TRUST_PROXY !== "true") return "unknown";
  const header = env.TRUSTED_PROXY_HEADER?.trim().toLowerCase();
  if (!header || !ALLOWED_PROXY_HEADERS.has(header)) return "unknown";
  const raw = req.headers.get(header);
  const candidate = header === "x-forwarded-for" ? raw?.split(",")[0]?.trim() : raw?.trim();
  return candidate && isIP(candidate) ? candidate : "unknown";
}

export class RequestSecurityError extends Error {
  status = 403;
}

export function assertSameOrigin(req: Request, env: Env = process.env) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase())) return;
  const supplied = req.headers.get("origin");
  let expected = new URL(req.url).origin;
  if (env.NEXT_PUBLIC_SITE_URL) {
    try { expected = new URL(env.NEXT_PUBLIC_SITE_URL).origin; } catch { /* runtime validation reports it */ }
  }
  if (!supplied || supplied !== expected) throw new RequestSecurityError("Request origin is not allowed.");
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site") throw new RequestSecurityError("Cross-site request is not allowed.");
}
