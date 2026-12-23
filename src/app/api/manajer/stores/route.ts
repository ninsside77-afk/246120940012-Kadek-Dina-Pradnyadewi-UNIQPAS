import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms, settings, stores } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";

const CODE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET() {
  const denied = await requireManager();
  if (denied) return denied;

  const [storeRows, roomRows] = await Promise.all([
    db.select().from(stores).orderBy(asc(stores.id)),
    db.select().from(rooms),
  ]);

  return NextResponse.json({
    stores: storeRows.map((s) => ({
      ...s,
      roomCount: roomRows.filter((r) => r.storeId === s.id).length,
    })),
  });
}

export async function POST(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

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

  const existing = await db.select().from(stores).where(eq(stores.code, code));
  if (existing[0]) {
    return NextResponse.json({ error: `Kode gerai ${code} sudah dipakai` }, { status: 409 });
  }

  const inserted = await db
    .insert(stores)
    .values({ code, name, city: city || null })
    .returning();
  const store = inserted[0];
  // Setiap gerai punya satu baris pengaturan (nilai awal PRD bagian 8.2)
  await db.insert(settings).values({ storeId: store.id });

  return NextResponse.json({ ok: true, store }, { status: 201 });
}
