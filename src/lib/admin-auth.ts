import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getEnv } from "@/lib/env";
import { UserFacingError } from "@/lib/errors";

// One shared admin password from env, no user accounts. After a correct password the browser
// gets a signed cookie (an HMAC, i.e. a tamper-proof stamp only our SESSION_SECRET can make).
export const SESSION_COOKIE = "paginly_admin";
export const SESSION_HOURS = 12;

function sign(payload: string): string {
  return createHmac("sha256", getEnv().SESSION_SECRET).update(payload).digest("base64url");
}

// Compares two strings in constant time. Hashing first makes both the same length, so even
// the length of the real password is not leaked by timing.
function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function passwordMatches(input: string): boolean {
  return safeEqual(input, getEnv().ADMIN_PASSWORD);
}

export function newSessionValue(): string {
  const expires = Date.now() + SESSION_HOURS * 3600 * 1000;
  const payload = `v1.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export function sessionValueIsValid(value: string | undefined): boolean {
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const payload = `${parts[0]}.${parts[1]}`;
  if (!safeEqual(parts[2], sign(payload))) return false;
  const expires = Number(parts[1]);
  return Number.isFinite(expires) && expires > Date.now();
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_HOURS * 3600,
};

export async function isAdmin(): Promise<boolean> {
  // Checking expiry reads the clock. connection() marks this as request-time only,
  // so Next never tries to prerender or prefetch it.
  await connection();
  const store = await cookies();
  return sessionValueIsValid(store.get(SESSION_COOKIE)?.value);
}

// Every admin action calls this first. Server actions are public POST endpoints,
// so hiding the page is not enough: each action must check the cookie itself.
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new UserFacingError("Your session ended. Please sign in again.");
}
