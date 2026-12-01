import "server-only";
import { getDb, newId } from "@/db";
import { getCurrentUser } from "./auth";
import { clientIdentity } from "./request-security";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "./rate-limit";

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

export const clientIp = (req: Request) => clientIdentity(req);

/** Per-IP limit for the AI endpoints. */
export async function rateLimited(req: Request, limit = Number(process.env.AI_RATE_LIMIT_PER_MIN ?? 30)) {
  const [db, user] = await Promise.all([getDb(), getCurrentUser()]);
  const result = await consumeDbRateLimit(db, { namespace: "expensive", actors: [requestActor(req), ...(user ? [`account:${user.id}`] : [])], limit, windowMs: 60_000 });
  return result.limited ? rateLimitResponse(result.retryAfter) : null;
}
