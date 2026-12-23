import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { products, queueTickets, rooms, stores, swapRequests } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { expireNoShows } from "@/lib/queue";

type Params = { params: Promise<{ gerai: string }> };

async function authorize(gerai: string) {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Belum login" }, { status: 401 }) };
  if (session.role !== "runner" && session.role !== "manager") {
    return { error: NextResponse.json({ error: "Akses ditolak" }, { status: 403 }) };
  }
  if (session.role === "runner" && session.storeId !== gerai) {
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

  const [roomsList, tickets, productList, swapRows] = await Promise.all([
    db.select().from(rooms).where(eq(rooms.storeId, store.id)),
    db.select().from(queueTickets).where(eq(queueTickets.storeId, store.id)),
    db.select().from(products),
    db.select().from(swapRequests).orderBy(desc(swapRequests.requestedAt)),
  ]);

  const ticketById = new Map(tickets.map((t) => [t.id, t]));
  const swaps = swapRows
    .filter((s) => ticketById.has(s.ticketId))
    .map((s) => {
      const ticket = ticketById.get(s.ticketId)!;
      const room = roomsList.find((r) => r.id === ticket.roomId);
      const src = productList.find((p) => p.id === s.productId);
      const dst = s.toProductId ? productList.find((p) => p.id === s.toProductId) : null;
      return {
        id: s.id,
        status: s.status,
        ticketNumber: ticket.number,
        roomCode: room?.code ?? "-",
        productName: src?.name ?? "-",
        productRack: src?.rackLocation ?? "-",
        toProductName: dst?.name ?? null,
        toProductRack: dst?.rackLocation ?? null,
        fromSize: s.fromSize,
        toSize: s.toSize,
        toColor: s.toColor,
        requestedAt: s.requestedAt,
        pickedAt: s.pickedAt,
        deliveredAt: s.deliveredAt,
      };
    });

  const active = swaps.filter((s) => s.status === "requested" || s.status === "picked");
  const recent = swaps
    .filter((s) => s.status !== "requested" && s.status !== "picked")
    .slice(0, 10);

  return NextResponse.json({
    store: { code: store.code, name: store.name },
    active,
    recent,
  });
}

export async function POST(request: Request, { params }: Params) {
  const { gerai } = await params;
  const auth = await authorize(gerai);
  if ("error" in auth) return auth.error;
  const { session, store } = auth as {
    session: NonNullable<Awaited<ReturnType<typeof getSession>>>;
    store: typeof stores.$inferSelect;
  };

  const body = await request.json().catch(() => ({}));
  const action = String(body.action || "");
  const swapId = Number(body.swapId);

  const rows = await db.select().from(swapRequests).where(eq(swapRequests.id, swapId));
  const swap = rows[0];
  if (!swap) return NextResponse.json({ error: "Tiket tukar tidak ditemukan" }, { status: 404 });

  const ticketRows = await db.select().from(queueTickets).where(eq(queueTickets.id, swap.ticketId));
  const ticket = ticketRows[0];
  if (!ticket || ticket.storeId !== store.id) {
    return NextResponse.json({ error: "Tiket tukar bukan milik gerai ini" }, { status: 403 });
  }

  if (action === "pickup") {
    if (swap.status !== "requested") {
      return NextResponse.json({ error: "Tiket tukar tidak berstatus Diminta" }, { status: 400 });
    }
    await db
      .update(swapRequests)
      .set({ status: "picked", pickedAt: new Date().toISOString(), runnerId: session.userId })
      .where(eq(swapRequests.id, swapId));
    return NextResponse.json({ ok: true });
  }

  if (action === "deliver") {
    if (swap.status !== "picked") {
      return NextResponse.json({ error: "Tiket tukar belum diambil" }, { status: 400 });
    }
    await db
      .update(swapRequests)
      .set({ status: "delivered", deliveredAt: new Date().toISOString(), runnerId: session.userId })
      .where(eq(swapRequests.id, swapId));
    return NextResponse.json({ ok: true });
  }

  if (action === "unavailable") {
    if (swap.status !== "requested" && swap.status !== "picked") {
      return NextResponse.json(
        { error: "Tiket tukar sudah selesai atau tidak aktif" },
        { status: 400 }
      );
    }
    await db
      .update(swapRequests)
      .set({ status: "unavailable", runnerId: session.userId })
      .where(eq(swapRequests.id, swapId));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
}
