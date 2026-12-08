import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { getDb, newId, toApp } from "@/db";
import type { User } from "@/db/schema";
import { assertSameOrigin, RequestSecurityError } from "./request-security";
import { isAdministratorRole, isStaffRole, type StaffRole } from "./auth-policy";

export { SESSION_COOKIE } from "./cookie-name";
import { LEGACY_SESSION_COOKIE, SESSION_COOKIE, SESSION_DAYS, readSessionToken } from "./cookie-name";
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export type Role = StaffRole;
export const isStaff = isStaffRole;
export const isAdmin = isAdministratorRole;

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const db = await getDb();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await db.sessions.insertOne({ _id: sha(token), userId, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt, priority: "high",
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = readSessionToken(jar);
  if (token) {
    const db = await getDb();
    await db.sessions.deleteOne({ _id: sha(token) });
  }
  jar.delete(SESSION_COOKIE);
  jar.delete(LEGACY_SESSION_COOKIE);
}

/**
 * Invalidates the current session in the database. Safe to call from Server Components
 * (which may not modify cookies); the stale cookie is then simply ignored.
 */
export async function revokeCurrentSession() {
  const token = readSessionToken(await cookies());
  if (!token) return;
  const db = await getDb();
  await db.sessions.deleteOne({ _id: sha(token) });
}

/** The signed-in user for this request (cached per request), or null. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = readSessionToken(await cookies());
  if (!token) return null;
  const db = await getDb();
  const session = await db.sessions.findOne({ _id: sha(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  return toApp(await db.users.findOne({ _id: session.userId })) as User | null;
});

export class AuthError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** For route handlers: throws AuthError (caught by `guard`) unless the user has the role. */
export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new AuthError(401, "Please sign in.");
  return u;
}
export async function requireStaff() {
  const u = await requireUser();
  if (!isStaff(u)) throw new AuthError(403, "Only admins and sub-admins can do this.");
  return u;
}
export async function requireAdmin() {
  const u = await requireUser();
  if (!isAdmin(u)) throw new AuthError(403, "Only admins can do this.");
  return u;
}

/** Wraps a route handler so AuthErrors become JSON responses. */
export function guard<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      if (args[0] instanceof Request) assertSameOrigin(args[0]);
      return await fn(...args);
    } catch (e) {
      if (e instanceof AuthError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof RequestSecurityError) return Response.json({ error: "Request rejected." }, { status: e.status });
      throw e;
    }
  };
}

export async function logActivity(userId: string | null, action: string, targetId?: string | null, targetTitle?: string | null) {
  try {
    const db = await getDb();
    await db.activity.insertOne({ _id: newId(), userId, action, targetId: targetId ?? null, targetTitle: targetTitle ?? null, createdAt: new Date() });
  } catch { /* best effort */ }
}
