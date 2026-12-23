import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { products, queueTickets, rooms, stores, swapRequests, users } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";
import { jakartaDateKey } from "@/lib/jakarta";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const url = new URL(request.url);
  const today = jakartaDateKey();
  const dateParam = url.searchParams.get("date") || today;
  const date = DATE_RE.test(dateParam) ? dateParam : today;
  const storeCode = url.searchParams.get("store") || "all";

  const [storeRows, ticketRows, swapRows, roomRows, productRows, userRows] = await Promise.all([
    db.select().from(stores).orderBy(asc(stores.id)),
    db.select().from(queueTickets),
    db.select().from(swapRequests),
    db.select().from(rooms),
    db.select().from(products),
    db.select().from(users),
  ]);

  const scopeStores =
    storeCode === "all" ? storeRows : storeRows.filter((s) => s.code === storeCode);
  if (scopeStores.length === 0) {
    return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });
  }
  const storeIds = new Set(scopeStores.map((s) => s.id));
  const storeName = (id: number) => storeRows.find((s) => s.id === id)?.name ?? "-";
  const storeCodeOf = (id: number) => storeRows.find((s) => s.id === id)?.code ?? "-";
  const roomCode = (id: number | null) => roomRows.find((r) => r.id === id)?.code ?? null;

  const tickets = ticketRows
    .filter(
      (t) =>
        storeIds.has(t.storeId) &&
        t.createdAt &&
        jakartaDateKey(new Date(t.createdAt)) === date
    )
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  const ticketById = new Map(ticketRows.map((t) => [t.id, t]));

  const historyTickets = tickets.map((t) => ({
    id: t.id,
    number: t.number,
    storeCode: storeCodeOf(t.storeId),
    storeName: storeName(t.storeId),
    status: t.status ?? "waiting",
    source: t.source ?? "self",
    itemCount: t.itemCount ?? 0,
    roomCode: roomCode(t.roomId),
    createdAt: t.createdAt,
    calledAt: t.calledAt,
    enteredAt: t.enteredAt,
    finishedAt: t.finishedAt,
  }));

  const swaps = swapRows
    .filter((s) => {
      const t = ticketById.get(s.ticketId);
      return (
        t &&
        storeIds.has(t.storeId) &&
        s.requestedAt &&
        jakartaDateKey(new Date(s.requestedAt)) === date
      );
    })
    .sort(
      (a, b) =>
        new Date(b.requestedAt || 0).getTime() - new Date(a.requestedAt || 0).getTime()
    );

  const historySwaps = swaps.map((s) => {
    const t = ticketById.get(s.ticketId)!;
    const src = productRows.find((p) => p.id === s.productId);
    const dst = s.toProductId ? productRows.find((p) => p.id === s.toProductId) : null;
    const runner = s.runnerId ? userRows.find((u) => u.id === s.runnerId) : null;
    return {
      id: s.id,
      ticketNumber: t.number,
      storeCode: storeCodeOf(t.storeId),
      storeName: storeName(t.storeId),
      roomCode: roomCode(t.roomId),
      productName: src?.name ?? "-",
      productRack: src?.rackLocation ?? "-",
      toProductName: dst?.name ?? null,
      fromSize: s.fromSize,
      toSize: s.toSize,
      toColor: s.toColor,
      status: s.status ?? "requested",
      runnerName: runner?.name ?? null,
      requestedAt: s.requestedAt,
      pickedAt: s.pickedAt,
      deliveredAt: s.deliveredAt,
    };
  });

  return NextResponse.json({
    date,
    store: storeCode,
    today,
    stores: storeRows.map((s) => ({ code: s.code, name: s.name })),
    tickets: historyTickets,
    swaps: historySwaps,
  });
}
