import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { now, one, run, setting } from "./db";
import type { User } from "./types";

const COOKIE = "ccms_session";
const LIFE = 12 * 3600;
const digest = (t: string) => createHash("sha256").update(t).digest("hex");

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const expires = Math.floor(Date.now() / 1000) + LIFE;
  await run("DELETE FROM sessions WHERE expires_at < @t", { t: Math.floor(Date.now() / 1000) });
  await run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (@h, @u, @e)", { h: digest(token), u: userId, e: expires });
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: LIFE });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await run("DELETE FROM sessions WHERE token_hash = @h", { h: digest(token) });
  jar.delete(COOKIE);
}
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return (await one<User>(
    `SELECT u.id, u.name, u.name_hi, u.username, u.role, u.designation, u.department_id, u.active
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = @h AND s.expires_at > @t AND u.active = 1`,
    { h: digest(token), t: Math.floor(Date.now() / 1000) },
  )) ?? null;
});
export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}
export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin") throw new Error("Only an administrator can change case records.");
  return u;
}
/** The one department a user is limited to, or null when they may see everything. */
export async function scopeOf(u: User): Promise<number | null> {
  return u.role === "officer" && (await setting("officer_scope")) !== "all" ? (u.department_id ?? -1) : null;
}
export async function audit(u: User, action: string, target: string) {
  await run("INSERT INTO audit (user_id, user_name, action, target, created_at) VALUES (@id, @name, @action, @target, @at)", { id: u.id, name: u.name, action, target, at: now() });
}
