import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { queueTickets, rooms } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseRoomCode } from "@/lib/room-code";

type Params = { params: Promise<{ id: string }> };

async function requireManager() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  if (session.role !== "manager") {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }
  return null;
}

export async function PATCH(request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const roomId = Number(id);
  const rows = await db.select().from(rooms).where(eq(rooms.id, roomId));
  const room = rows[0];
  if (!room) return NextResponse.json({ error: "Bilik tidak ditemukan" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const parsed = parseRoomCode(body.code);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const siblings = await db.select().from(rooms).where(eq(rooms.storeId, room.storeId));
  if (siblings.some((r) => r.code === parsed.code && r.id !== roomId)) {
    return NextResponse.json(
      { error: `Kode bilik ${parsed.code} sudah dipakai di gerai ini` },
      { status: 409 }
    );
  }

  try {
    await db.update(rooms).set({ code: parsed.code }).where(eq(rooms.id, roomId));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: `Kode bilik ${parsed.code} sudah dipakai di gerai ini` },
      { status: 409 }
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const roomId = Number(id);
  const rows = await db.select().from(rooms).where(eq(rooms.id, roomId));
  const room = rows[0];
  if (!room) return NextResponse.json({ error: "Bilik tidak ditemukan" }, { status: 404 });

  const used = await db.select().from(queueTickets).where(eq(queueTickets.roomId, roomId));
  if (used.length > 0) {
    return NextResponse.json(
      { error: "Bilik tidak dapat dihapus karena sudah memiliki riwayat tiket" },
      { status: 409 }
    );
  }

  await db.delete(rooms).where(eq(rooms.id, roomId));
  return NextResponse.json({ ok: true });
}
