import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { queueTickets, rooms, settings, stores, users } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";

type Params = { params: Promise<{ id: string }> };
const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function PATCH(request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const storeId = Number(id);
  const rows = await db.select().from(stores).where(eq(stores.id, storeId));
  const store = rows[0];
  if (!store) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const code = String(body.code ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim();
  const city = String(body.city ?? "").trim();

  if (!name) return NextResponse.json({ error: "Nama gerai wajib diisi" }, { status: 400 });
  if (!CODE_RE.test(code)) {
    return NextResponse.json(
      { error: "Kode gerai hanya huruf kecil, angka, dan tanda hubung (contoh: living-world)" },
      { status: 400 }
    );
  }

  const all = await db.select().from(stores);
  if (all.some((s) => s.code === code && s.id !== storeId)) {
    return NextResponse.json({ error: `Kode gerai ${code} sudah dipakai` }, { status: 409 });
  }

  await db
    .update(stores)
    .set({ code, name, city: city || null })
    .where(eq(stores.id, storeId));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const storeId = Number(id);
  const rows = await db.select().from(stores).where(eq(stores.id, storeId));
  const store = rows[0];
  if (!store) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  const [roomRows, userRows, ticketRows] = await Promise.all([
    db.select().from(rooms).where(eq(rooms.storeId, storeId)),
    db.select().from(users).where(eq(users.storeId, storeId)),
    db.select().from(queueTickets).where(eq(queueTickets.storeId, storeId)),
  ]);
  if (roomRows.length > 0 || userRows.length > 0 || ticketRows.length > 0) {
    return NextResponse.json(
      { error: "Gerai tidak dapat dihapus karena masih memiliki bilik, akun, atau riwayat tiket" },
      { status: 409 }
    );
  }

  await db.delete(settings).where(eq(settings.storeId, storeId));
  await db.delete(stores).where(eq(stores.id, storeId));
  return NextResponse.json({ ok: true });
}
