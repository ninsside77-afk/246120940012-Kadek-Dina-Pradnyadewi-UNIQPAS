import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { queueTickets, rooms, settings, stores } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { expireNoShows } from "@/lib/queue";
import { jakartaDateKey, nextTicketNumber } from "@/lib/jakarta";

type Params = { params: Promise<{ gerai: string }> };

async function authorize(gerai: string) {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Belum login" }, { status: 401 }) };
  if (session.role !== "staff" && session.role !== "manager") {
    return { error: NextResponse.json({ error: "Akses ditolak" }, { status: 403 }) };
  }
  if (session.role === "staff" && session.storeId !== gerai) {
    return { error: NextResponse.json({ error: "Akses gerai lain ditolak" }, { status: 403 }) };
  }
  const storeRows = await db.select().from(stores).where(eq(stores.code, gerai));
  const store = storeRows[0];
  if (!store) return { error: NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 }) };
  return { session, store };
}

export async function GET(_request: Request, { params }: Params) {
  const { gerai } = await params;
  const auth = await authorize(gerai);
  if ("error" in auth) return auth.error;
  const { store } = auth as { store: typeof stores.$inferSelect };

  await expireNoShows(store.id);

  const [roomsList, settingRows, tickets] = await Promise.all([
    db.select().from(rooms).where(eq(rooms.storeId, store.id)).orderBy(asc(rooms.id)),
    db.select().from(settings).where(eq(settings.storeId, store.id)),
    db
      .select()
      .from(queueTickets)
      .where(eq(queueTickets.storeId, store.id))
      .orderBy(asc(queueTickets.createdAt)),
  ]);

  // Urutan bilik numerik: 1, 2, 3, ..., 10, 11, 12
  const sortedRooms = [...roomsList].sort((a, b) => Number(a.code) - Number(b.code));

  const todayKey = jakartaDateKey();
  const todayTickets = tickets
    .filter((t) => t.createdAt && jakartaDateKey(new Date(t.createdAt)) === todayKey)
    .map((t) => ({
      ...t,
      roomCode: sortedRooms.find((r) => r.id === t.roomId)?.code ?? null,
    }));

  return NextResponse.json({
    store: { code: store.code, name: store.name },
    rooms: sortedRooms,
    settings: settingRows[0] || null,
    tickets: todayTickets,
  });
}

export async function POST(request: Request, { params }: Params) {
  const { gerai } = await params;
  const auth = await authorize(gerai);
  if ("error" in auth) return auth.error;
  const { store } = auth as { store: typeof stores.$inferSelect };

  await expireNoShows(store.id);

  const body = await request.json().catch(() => ({}));
  const action = String(body.action || "");

  const settingRows = await db.select().from(settings).where(eq(settings.storeId, store.id));
  const maxItems = settingRows[0]?.maxItemsPerSession ?? 3;

  if (action === "call") {
    const roomId = Number(body.roomId);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      return NextResponse.json(
        { error: "Pilih bilik yang tersedia terlebih dahulu" },
        { status: 400 }
      );
    }

    const roomRows = await db.select().from(rooms).where(eq(rooms.id, roomId));
    const room = roomRows[0];
    if (!room || room.storeId !== store.id) {
      return NextResponse.json({ error: "Bilik tidak ditemukan di gerai ini" }, { status: 404 });
    }
    if (room.status !== "available") {
      return NextResponse.json(
        { error: `Bilik ${room.code} tidak tersedia untuk memanggil antrean` },
        { status: 400 }
      );
    }

    const waiting = await db
      .select()
      .from(queueTickets)
      .where(eq(queueTickets.storeId, store.id))
      .orderBy(asc(queueTickets.createdAt));
    const next = waiting.find((t) => t.status === "waiting");
    if (!next) return NextResponse.json({ error: "Tidak ada antrean yang menunggu" }, { status: 400 });

    await db
      .update(queueTickets)
      .set({ status: "called", calledAt: new Date().toISOString(), roomId: room.id })
      .where(eq(queueTickets.id, next.id));
    await db.update(rooms).set({ status: "occupied" }).where(eq(rooms.id, room.id));
    return NextResponse.json({ ok: true, called: next.number, roomCode: room.code });
  }

  if (action === "enter") {
    const ticketId = Number(body.ticketId);
    const itemCount = Number(body.itemCount);
    if (!Number.isInteger(itemCount) || itemCount < 1) {
      return NextResponse.json({ error: "Jumlah barang minimal 1" }, { status: 400 });
    }
    if (itemCount > maxItems) {
      return NextResponse.json(
        { error: `Jumlah barang melebihi batas (${maxItems} barang per sesi)` },
        { status: 400 }
      );
    }
    const rows = await db.select().from(queueTickets).where(eq(queueTickets.id, ticketId));
    const ticket = rows[0];
    if (!ticket || ticket.storeId !== store.id) {
      return NextResponse.json({ error: "Tiket tidak ditemukan" }, { status: 404 });
    }
    if (ticket.status !== "called" && ticket.status !== "in_room") {
      return NextResponse.json({ error: "Tiket belum dipanggil" }, { status: 400 });
    }
    await db
      .update(queueTickets)
      .set({ status: "in_room", itemCount, enteredAt: new Date().toISOString() })
      .where(eq(queueTickets.id, ticketId));
    return NextResponse.json({ ok: true });
  }

  if (action === "finish") {
    const ticketId = Number(body.ticketId);
    const rows = await db.select().from(queueTickets).where(eq(queueTickets.id, ticketId));
    const ticket = rows[0];
    if (!ticket || ticket.storeId !== store.id) {
      return NextResponse.json({ error: "Tiket tidak ditemukan" }, { status: 404 });
    }
    if (ticket.status !== "in_room") {
      return NextResponse.json({ error: "Tiket tidak sedang di bilik" }, { status: 400 });
    }
    await db
      .update(queueTickets)
      .set({ status: "done", finishedAt: new Date().toISOString() })
      .where(eq(queueTickets.id, ticketId));
    if (ticket.roomId) {
      await db.update(rooms).set({ status: "available" }).where(eq(rooms.id, ticket.roomId));
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "room") {
    const roomId = Number(body.roomId);
    const status = String(body.status || "");
    if (!["available", "occupied", "closed"].includes(status)) {
      return NextResponse.json({ error: "Status bilik tidak valid" }, { status: 400 });
    }
    const roomRows = await db.select().from(rooms).where(eq(rooms.id, roomId));
    const room = roomRows[0];
    if (!room || room.storeId !== store.id) {
      return NextResponse.json({ error: "Bilik tidak ditemukan" }, { status: 404 });
    }
    await db.update(rooms).set({ status }).where(eq(rooms.id, roomId));
    return NextResponse.json({ ok: true });
  }

  if (action === "manual") {
    const all = await db
      .select()
      .from(queueTickets)
      .where(eq(queueTickets.storeId, store.id))
      .orderBy(asc(queueTickets.createdAt));
    const todayKey = jakartaDateKey();
    const todayNumbers = all
      .filter((t) => t.createdAt && jakartaDateKey(new Date(t.createdAt)) === todayKey)
      .map((t) => t.number);
    const number = nextTicketNumber(todayNumbers);
    await db.insert(queueTickets).values({
      storeId: store.id,
      number,
      status: "waiting",
      source: "staff",
      deviceToken: null,
      itemCount: 0,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true, number }, { status: 201 });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
}
