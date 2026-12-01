import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { DB } from "@/db";

const PROFANITY: Record<string, string[]> = {
  en: ["asshole", "bastard", "crap", "damn", "fuck", "shit"],
  nl: ["klootzak", "kut", "tyfus", "godverdomme"],
  fr: ["connard", "merde", "putain", "salope"],
};

const escapeRegex = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function cleanCommentText(input: string) {
  return input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

export function cleanCommentName(input: string) {
  return input.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

export function maskProfanity(text: string, language: string) {
  const words = [...new Set([...PROFANITY.en, ...(PROFANITY[language] ?? [])])];
  if (!words.length) return text;
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])(${words.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}])`, "giu");
  return text.replace(pattern, (_, prefix: string) => `${prefix}***`);
}

export function hashPrivate(value: string) {
  return createHmac("sha256", formSecrets()[0])
    .update(value)
    .digest("hex");
}

export function hashPrivateCandidates(value: string) {
  return [...new Set(formSecrets().map((secret) => createHmac("sha256", secret).update(value).digest("hex")))];
}

function formSecrets() {
  const current = process.env.COMMENT_HASH_SECRET;
  if (!current || current.length < 32) throw new Error("COMMENT_HASH_SECRET is not configured securely.");
  return [current, process.env.COMMENT_HASH_LEGACY_SECRET].filter((secret): secret is string => !!secret);
}

export function createCommentFormToken(now = Date.now()) {
  const payload = `${now}.${randomBytes(16).toString("hex")}`;
  const signature = createHmac("sha256", formSecrets()[0]).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

export function validateCommentFormToken(token: string, now = Date.now()): "invalid" | "tooFast" | "expired" | null {
  const [timestamp, nonce, signature, ...rest] = token.split(".");
  if (rest.length || !/^\d+$/.test(timestamp ?? "") || !/^[a-f\d]{32}$/i.test(nonce ?? "") || !/^[a-f\d]{64}$/i.test(signature ?? "")) return "invalid";
  const payload = `${timestamp}.${nonce}`;
  const received = Buffer.from(signature, "hex");
  const valid = formSecrets().some((secret) => {
    const expected = createHmac("sha256", secret).update(payload).digest();
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
  if (!valid) return "invalid";
  const age = now - Number(timestamp);
  if (age < 3000) return "tooFast";
  if (age > 86_400_000) return "expired";
  return null;
}

async function consumeWindow(db: DB, key: string, windowMs: number, limit: number, now: number) {
  const start = Math.floor(now / windowMs) * windowMs;
  const id = createHash("sha256").update(`${key}:${start}:${windowMs}`).digest("hex");
  await db.commentRateLimits.updateOne(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(start + windowMs * 2) } },
    { upsert: true },
  );
  const count = await db.commentRateLimits.findOne({ _id: id }, { projection: { count: 1 } });
  return (count?.count ?? 0) > limit;
}

/** Persistent fixed-window limits apply independently to the request IP and signed-in account. */
export async function commentRateLimited(db: DB, ipHash: string, userId: string | null) {
  const actors = [`ip:${ipHash}`, ...(userId ? [`user:${userId}`] : [])];
  const now = Date.now();
  let limited = false;
  for (const actor of actors) {
    const minute = await consumeWindow(db, actor, 60_000, 3, now);
    const day = await consumeWindow(db, actor, 86_400_000, 20, now);
    limited ||= minute || day;
  }
  return limited;
}
