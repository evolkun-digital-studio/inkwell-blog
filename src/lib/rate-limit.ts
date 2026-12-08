import { createHash } from "node:crypto";
import type { DB } from "@/db";
import { LEGACY_VISITOR_COOKIE, VISITOR_COOKIE } from "./cookie-name";
import { clientIdentity } from "./request-security";

type RateLimitDoc = { _id: string; count: number; expiresAt: Date };
export type AtomicRateLimitCollection = {
  findOneAndUpdate(
    filter: { _id: string },
    update: { $inc: { count: number }; $setOnInsert?: { expiresAt: Date } },
    options?: { upsert: boolean; returnDocument: "after" },
  ): Promise<RateLimitDoc | null>;
};
export type RateLimitOptions = { namespace: string; actors: string[]; limit: number; windowMs: number; now?: number };

export async function consumeRateLimit(collection: AtomicRateLimitCollection, options: RateLimitOptions) {
  const now = options.now ?? Date.now();
  const start = Math.floor(now / options.windowMs) * options.windowMs;
  const expiresAt = new Date(start + options.windowMs * 2);
  let limited = false;
  for (const actor of [...new Set(options.actors)]) {
    const id = createHash("sha256").update(`${options.namespace}:${actor}:${start}:${options.windowMs}`).digest("hex");
    const row = await collection.findOneAndUpdate(
      { _id: id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt } }, { upsert: true, returnDocument: "after" },
    );
    limited ||= (row?.count ?? options.limit + 1) > options.limit;
  }
  return { limited, retryAfter: Math.max(1, Math.ceil((start + options.windowMs - now) / 1000)) };
}

export function requestActor(req: Request) {
  const trustedIp = clientIdentity(req);
  if (trustedIp !== "unknown") return `ip:${trustedIp}`;
  const parts = req.headers.get("cookie")?.split(";").map((part) => part.trim()) ?? [];
  const read = (name: string) => parts.find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
  const cookie = read(VISITOR_COOKIE) || read(LEGACY_VISITOR_COOKIE);
  return cookie && /^[a-f\d-]{20,80}$/i.test(cookie) ? `visitor:${cookie}` : "client:unknown";
}

export const consumeDbRateLimit = (db: DB, options: RateLimitOptions) => consumeRateLimit(db.rateLimits, options);

export function rateLimitResponse(retryAfter: number, message = "Too many requests. Try again later.") {
  return Response.json({ error: message }, { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } });
}
