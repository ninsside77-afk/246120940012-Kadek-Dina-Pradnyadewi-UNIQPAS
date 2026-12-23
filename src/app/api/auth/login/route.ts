import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stores, users } from "@/db/schema";
import { verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();
    const emailNorm = String(email || "").trim().toLowerCase();

    const rows = await db.select().from(users).where(eq(users.email, emailNorm));
    const user = rows[0];
    if (!user || user.isActive === 0 || !verifyPassword(String(password || ""), user.passwordHash)) {
      return NextResponse.json({ error: "Email atau kata sandi salah" }, { status: 401 });
    }

    let storeCode: string | null = null;
    if (user.storeId) {
      const s = await db.select().from(stores).where(eq(stores.id, user.storeId));
      storeCode = s[0]?.code || null;
    }

    const redirect =
      user.role === "manager"
        ? "/manajer"
        : user.role === "staff"
          ? `/staf/${storeCode}`
          : `/runner/${storeCode}`;

    const res = NextResponse.json({ ok: true, role: user.role, store: storeCode, redirect });
    res.cookies.set("user-id", String(user.id), { httpOnly: true, path: "/", sameSite: "lax" });
    res.cookies.set("user-name", user.name, { httpOnly: true, path: "/", sameSite: "lax" });
    res.cookies.set("user-role", user.role, { httpOnly: true, path: "/", sameSite: "lax" });
    res.cookies.set("user-store-id", storeCode || "", { httpOnly: true, path: "/", sameSite: "lax" });
    return res;
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan" }, { status: 500 });
  }
}
