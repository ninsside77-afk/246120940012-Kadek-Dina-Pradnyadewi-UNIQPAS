import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms, stores } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseRoomCode } from "@/lib/room-code";

async function requireManager() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  if (session.role !== "manager") {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }
  return null;
}

export async function GET() {
  const denied = await requireManager();
  if (denied) return denied;

  const [storeRows, roomRows] = await Promise.all([
    db.select().from(stores).orderBy(asc(stores.id)),
    db.select().from(rooms).orderBy(asc(rooms.id)),
  ]);

  return NextResponse.json({
    stores: storeRows.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      city: s.city,
      rooms: roomRows
        .filter((r) => r.storeId === s.id)
        .sort((a, b) => Number(a.code) - Number(b.code)),
    })),
  });
}

export async function POST(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const body = await request.json().catch(() => ({}));
  const storeId = Number(body.storeId);
  if (!Number.isInteger(storeId)) {
    return NextResponse.json({ error: "Gerai wajib dipilih" }, { status: 400 });
  }

  const storeRows = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!storeRows[0]) {
    return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });
  }

  const parsed = parseRoomCode(body.code);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const existing = await db.select().from(rooms).where(eq(rooms.storeId, storeId));
  if (existing.some((r) => r.code === parsed.code)) {
    return NextResponse.json(
      { error: `Kode bilik ${parsed.code} sudah dipakai di gerai ini` },
      { status: 409 }
    );
  }

  try {
    const info = await db
      .insert(rooms)
      .values({ storeId, code: parsed.code, status: "available" })
      .returning();
    return NextResponse.json({ ok: true, room: info[0] }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: `Kode bilik ${parsed.code} sudah dipakai di gerai ini` },
      { status: 409 }
    );
  }
}
