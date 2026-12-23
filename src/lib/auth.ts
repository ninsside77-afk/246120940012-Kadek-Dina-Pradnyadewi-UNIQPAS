import { randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export type Session = {
  userId: number;
  name: string;
  role: "staff" | "runner" | "manager";
  storeId: string | null;
};

export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const userId = c.get("user-id")?.value;
  const name = c.get("user-name")?.value;
  const role = c.get("user-role")?.value;
  const storeId = c.get("user-store-id")?.value || null;
  if (!userId || !role || !name) return null;
  return {
    userId: Number(userId),
    name,
    role: role as Session["role"],
    storeId,
  };
}

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
  return rows[0] || null;
}
