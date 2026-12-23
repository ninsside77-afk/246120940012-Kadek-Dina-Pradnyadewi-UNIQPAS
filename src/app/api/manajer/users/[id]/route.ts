import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stores, swapRequests, users } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";
import { hashPassword } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function PATCH(request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const userId = Number(id);
  const rows = await db.select().from(users).where(eq(users.id, userId));
  const user = rows[0];
  if (!user) return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
  if (user.role !== "staff" && user.role !== "runner") {
    return NextResponse.json({ error: "Hanya akun staf dan runner yang dapat diubah di sini" }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));

  const update: {
    name?: string;
    email?: string;
    passwordHash?: string;
    role?: string;
    storeId?: number;
    isActive?: number;
  } = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) return NextResponse.json({ error: "Nama wajib diisi" }, { status: 400 });
    update.name = name;
  }
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Format email tidak valid" }, { status: 400 });
    const all = await db.select().from(users);
    if (all.some((u) => u.email === email && u.id !== userId)) {
      return NextResponse.json({ error: `Email ${email} sudah dipakai` }, { status: 409 });
    }
    update.email = email;
  }
  if (body.password !== undefined && String(body.password) !== "") {
    const password = String(body.password);
    if (password.length < 6) {
      return NextResponse.json({ error: "Kata sandi minimal 6 karakter" }, { status: 400 });
    }
    update.passwordHash = hashPassword(password);
  }
  if (body.role !== undefined) {
    const role = String(body.role);
    if (role !== "staff" && role !== "runner") {
      return NextResponse.json({ error: "Role harus staff atau runner" }, { status: 400 });
    }
    update.role = role;
  }
  if (body.storeId !== undefined) {
    const storeId = Number(body.storeId);
    if (!Number.isInteger(storeId)) {
      return NextResponse.json({ error: "Gerai wajib dipilih" }, { status: 400 });
    }
    const storeRows = await db.select().from(stores).where(eq(stores.id, storeId));
    if (!storeRows[0]) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });
    update.storeId = storeId;
  }
  if (body.isActive !== undefined) {
    update.isActive = body.isActive ? 1 : 0;
  }

  if (Object.keys(update).length > 0) {
    await db.update(users).set(update).where(eq(users.id, userId));
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const userId = Number(id);
  const rows = await db.select().from(users).where(eq(users.id, userId));
  const user = rows[0];
  if (!user) return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
  if (user.role !== "staff" && user.role !== "runner") {
    return NextResponse.json({ error: "Hanya akun staf dan runner yang dapat dihapus di sini" }, { status: 400 });
  }

  const handled = await db.select().from(swapRequests).where(eq(swapRequests.runnerId, userId));
  if (handled.length > 0) {
    return NextResponse.json(
      { error: "Akun tidak dapat dihapus karena sudah menangani tiket tukar. Nonaktifkan akun ini saja." },
      { status: 409 }
    );
  }

  await db.delete(users).where(eq(users.id, userId));
  return NextResponse.json({ ok: true });
}
