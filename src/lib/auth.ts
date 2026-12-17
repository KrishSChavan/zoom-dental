import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { adminSessions, adminUsers } from "@/db/schema";
import { hashPassword, verifyPassword } from "./password";
import { type Result, UserError } from "./result";

const COOKIE = "zd_admin";
const DAYS = 14;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export type Admin = { id: number; name: string; email: string };

export const getAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: adminUsers.id, name: adminUsers.name, email: adminUsers.email })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, hashToken(token)), gt(adminSessions.expiresAt, new Date())));
  return row ?? null;
});

/** For admin pages. Call it in every page, not only the layout. */
export async function requireAdmin(): Promise<Admin> {
  return (await getAdmin()) ?? redirect("/admin/login");
}

/**
 * Wraps every admin change: refuses anyone who is not signed in, and turns
 * business-rule errors into a message the form can show.
 */
export async function adminAction<T = undefined>(work: (admin: Admin) => Promise<T>): Promise<Result<T>> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "You are signed out. Sign in again to save changes." };
  try {
    return { ok: true, data: await work(admin) } as Result<T>;
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "That did not save. Try again." };
  }
}

// Slows password guessing. In memory, so it resets on restart and is per server.
const attempts = new Map<string, { count: number; until: number }>();
let decoyHash: Promise<string> | undefined;

export async function signIn(emailRaw: string, password: string): Promise<Result> {
  const email = emailRaw.trim().toLowerCase();
  const now = Date.now();
  for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  const seen = attempts.get(email);
  if (seen && seen.count >= 8) return { ok: false, error: "Too many tries. Wait 15 minutes, then try again." };
  attempts.set(email, { count: (seen?.count ?? 0) + 1, until: now + 15 * 60_000 });

  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  // Do the same work for unknown emails so response time does not reveal them.
  const valid = await verifyPassword(password, user?.passwordHash ?? (await (decoyHash ??= hashPassword("decoy"))));
  if (!user || !valid) return { ok: false, error: "That email and password do not match." };

  attempts.delete(email);
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now + DAYS * 86_400_000);
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
  await db.insert(adminSessions).values({ tokenHash: hashToken(token), userId: user.id, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP, path: "/", expires: expiresAt,
  });
  return { ok: true };
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(token)));
  jar.delete(COOKIE);
}
