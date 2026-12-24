import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { products, queueTickets, rooms, settings, stores, swapRequests } from "@/db/schema";
import { expireNoShows, expireOldTickets } from "@/lib/queue";
import { jakartaDateKey, nextTicketNumber, ticketNumberValue } from "@/lib/jakarta";

type Params = { params: Promise<{ gerai: string }> };

async function getStore(code: string) {
  const rows = await db.select().from(stores).where(eq(stores.code, code));
  return rows[0] || null;
}

async function buildStatus(storeId: number, token: string | null) {
  const settingRows = await db.select().from(settings).where(eq(settings.storeId, storeId));
  const setting = settingRows[0];
  const roomsList = await db.select().from(rooms).where(eq(rooms.storeId, storeId));
  const productList = await db.select().from(products).orderBy(asc(products.id));

  const todayKey = jakartaDateKey();
  const allTickets = await db
    .select()
    .from(queueTickets)
    .where(eq(queueTickets.storeId, storeId))
    .orderBy(asc(queueTickets.createdAt));
  const todayTickets = allTickets.filter(
    (t) => t.createdAt && jakartaDateKey(new Date(t.createdAt)) === todayKey
  );

  let ticket = null;
  let swaps: Array<{
    id: number;
    status: string;
    productName: string;
    productRack: string;
    toProductName: string | null;
    fromSize: string | null;
    toSize: string | null;
    toColor: string | null;
    requestedAt: string | null;
    pickedAt: string | null;
    deliveredAt: string | null;
  }> = [];
  if (token) {
    const mine = allTickets.find(
      (t) =>
        t.deviceToken === token &&
        (t.status === "waiting" || t.status === "called" || t.status === "in_room")
    );
    if (mine) {
      const swapRows = await db
        .select()
        .from(swapRequests)
        .where(eq(swapRequests.ticketId, mine.id))
        .orderBy(desc(swapRequests.id));
      const mapped = swapRows.map((s) => {
        const src = productList.find((p) => p.id === s.productId);
        const dst = s.toProductId ? productList.find((p) => p.id === s.toProductId) : null;
        return {
          id: s.id,
          status: s.status ?? "requested",
          productName: src?.name ?? "-",
          productRack: src?.rackLocation ?? "-",
          toProductName: dst?.name ?? null,
          fromSize: s.fromSize,
          toSize: s.toSize,
          toColor: s.toColor,
          requestedAt: s.requestedAt,
          pickedAt: s.pickedAt,
          deliveredAt: s.deliveredAt,
        };
      });
      // Semua permintaan aktif lebih dulu, lalu yang baru selesai (maks 5 terakhir)
      swaps = [
        ...mapped.filter((s) => s.status === "requested" || s.status === "picked"),
        ...mapped
          .filter((s) => s.status !== "requested" && s.status !== "picked")
          .slice(0, 5),
      ];
      const room = roomsList.find((r) => r.id === mine.roomId);
      let position = 0;
      if (mine.status === "waiting") {
        const myNum = ticketNumberValue(mine.number);
        position =
          todayTickets.filter(
            (t) => t.status === "waiting" && ticketNumberValue(t.number) < myNum
          ).length + 1;
      }
      const activeRooms = Math.max(
        roomsList.filter((r) => r.status !== "closed").length,
        1
      );
      const avg = setting?.avgSessionMinutes ?? 8;
      const estimateMinutes = position ? Math.ceil((position * avg) / activeRooms) : 0;

      ticket = {
        id: mine.id,
        number: mine.number,
        status: mine.status,
        itemCount: mine.itemCount ?? 0,
        roomCode: room?.code ?? null,
        position,
        estimateMinutes,
        calledMessage:
          mine.status === "called" || mine.status === "in_room"
            ? `Giliranmu, menuju bilik ${room?.code ?? "-"}`
            : null,
      };
    }
  }

  return {
    ticket,
    swaps,
    maxItems: setting?.maxItemsPerSession ?? 3,
    products: productList.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      rackLocation: p.rackLocation,
    })),
  };
}

export async function GET(request: Request, { params }: Params) {
  const { gerai } = await params;
  const store = await getStore(gerai);
  if (!store) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  await expireNoShows(store.id);
  await expireOldTickets(store.id);
  const token = new URL(request.url).searchParams.get("token");
  const data = await buildStatus(store.id, token);
  return NextResponse.json(data);
}

export async function POST(request: Request, { params }: Params) {
  const { gerai } = await params;
  const store = await getStore(gerai);
  if (!store) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const token = String(body.token || "").trim();
  const action = String(body.action || "");
  if (!token) return NextResponse.json({ error: "Token perangkat tidak valid" }, { status: 400 });

  await expireNoShows(store.id);
  await expireOldTickets(store.id);

  if (action === "take") {
    const allTickets = await db
      .select()
      .from(queueTickets)
      .where(eq(queueTickets.storeId, store.id))
      .orderBy(asc(queueTickets.createdAt));

    const hasActive = allTickets.some(
      (t) =>
        t.deviceToken === token &&
        (t.status === "waiting" || t.status === "called" || t.status === "in_room")
    );
    if (hasActive) {
      return NextResponse.json(
        { error: "Kamu masih punya tiket antrean aktif di gerai ini" },
        { status: 409 }
      );
    }

    // Urutan reset tiap hari per gerai (zona waktu Asia/Jakarta)
    const todayKey = jakartaDateKey();
    const todayNumbers = allTickets
      .filter((t) => t.createdAt && jakartaDateKey(new Date(t.createdAt)) === todayKey)
      .map((t) => t.number);
    const number = nextTicketNumber(todayNumbers);

    await db.insert(queueTickets).values({
      storeId: store.id,
      number,
      status: "waiting",
      source: "self",
      deviceToken: token,
      itemCount: 0,
      createdAt: new Date().toISOString(),
    });

    const data = await buildStatus(store.id, token);
    return NextResponse.json(data, { status: 201 });
  }

  if (action === "cancel") {
    const allTickets = await db
      .select()
      .from(queueTickets)
      .where(eq(queueTickets.storeId, store.id));
    const mine = allTickets.find((t) => t.deviceToken === token && t.status === "waiting");
    if (!mine) {
      return NextResponse.json(
        { error: "Tidak ada antrean yang bisa dibatalkan" },
        { status: 400 }
      );
    }
    await db
      .update(queueTickets)
      .set({ status: "cancelled", finishedAt: new Date().toISOString() })
      .where(eq(queueTickets.id, mine.id));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
}