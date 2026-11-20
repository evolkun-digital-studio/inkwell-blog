import "server-only";
import { getDb, newId } from "@/db";
import { getCurrentUser } from "./auth";

export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

export async function logAI(action: string, tokens = 0) {
  try {
    const user = await getCurrentUser();
    if (!user) return;
    const db = await getDb();
    await db.aiUsage.insertOne({ _id: newId(), action, tokens, userId: user.id, createdAt: new Date() });
  } catch { /* usage logging is best-effort */ }
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";

/**
 * Simple in-memory sliding-window rate limit (per server instance — swap for Upstash/Redis when running many instances).
 * Returns true when `key` made more than `limit` calls inside `windowMs`.
 */
const hits = new Map<string, number[]>();
export function hit(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 50_000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return arr.length > limit;
}

/** Per-IP limit for the AI endpoints. */
export function rateLimited(req: Request, limit = Number(process.env.AI_RATE_LIMIT_PER_MIN ?? 30)) {
  return hit(`ai:${clientIp(req)}`, limit);
}
