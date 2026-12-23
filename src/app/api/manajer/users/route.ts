import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { stores, users } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";
import { hashPassword } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const denied = await requireManager();
  if (denied) return denied;

  const rows = await db.select().from(users).orderBy(asc(users.id));
  return NextResponse.json({
    users: rows
      .filter((u) => u.role === "staff" || u.role === "runner")
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        storeId: u.storeId,
        isActive: u.isActive,
      })),
  });
}

export async function POST(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const body = await request.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const role = String(body.role ?? "");
  const storeId = Number(body.storeId);

  if (!name) return NextResponse.json({ error: "Nama wajib diisi" }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Format email tidak valid" }, { status: 400 });
  if (password.length < 6) {
    return NextResponse.json({ error: "Kata sandi minimal 6 karakter" }, { status: 400 });
  }
  if (role !== "staff" && role !== "runner") {
    return NextResponse.json({ error: "Role harus staff atau runner" }, { status: 400 });
  }
  if (!Number.isInteger(storeId)) {
    return NextResponse.json({ error: "Gerai wajib dipilih" }, { status: 400 });
  }
  const storeRows = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!storeRows[0]) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  const existing = await db.select().from(users).where(eq(users.email, email));
  if (existing[0]) {
    return NextResponse.json({ error: `Email ${email} sudah dipakai` }, { status: 409 });
  }

  const inserted = await db
    .insert(users)
    .values({
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      storeId,
      isActive: 1,
    })
    .returning();
  const u = inserted[0];

  return NextResponse.json(
    {
      ok: true,
      user: { id: u.id, name: u.name, email: u.email, role: u.role, storeId: u.storeId, isActive: u.isActive },
    },
    { status: 201 }
  );
}
