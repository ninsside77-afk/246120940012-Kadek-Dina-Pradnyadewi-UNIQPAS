import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { queueTickets, rooms, stores } from "@/db/schema";
import { expireNoShows } from "@/lib/queue";

type Params = { params: Promise<{ gerai: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { gerai } = await params;
  const storeRows = await db.select().from(stores).where(eq(stores.code, gerai));
  const store = storeRows[0];
  if (!store) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  await expireNoShows(store.id);

  const roomsList = await db.select().from(rooms).where(eq(rooms.storeId, store.id));
  const tickets = await db
    .select()
    .from(queueTickets)
    .where(eq(queueTickets.storeId, store.id))
    .orderBy(asc(queueTickets.createdAt));

  // Nomor yang sedang dipanggil / sedang di bilik (yang terakhir dipanggil)
  const serving = tickets
    .filter((t) => t.status === "called" || t.status === "in_room")
    .sort((a, b) => new Date(b.calledAt || 0).getTime() - new Date(a.calledAt || 0).getTime());
  const current = serving[0] || null;
  const currentRoom = current?.roomId ? roomsList.find((r) => r.id === current.roomId) : null;

  const nextThree = tickets.filter((t) => t.status === "waiting").slice(0, 3);

  return NextResponse.json({
    store: { code: store.code, name: store.name },
    current: current
      ? { number: current.number, roomCode: currentRoom?.code ?? "-", status: current.status }
      : null,
    nextThree: nextThree.map((t) => ({ number: t.number })),
  });
}
