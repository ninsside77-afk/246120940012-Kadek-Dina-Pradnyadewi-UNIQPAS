import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { products, queueTickets, stores, swapRequests } from "@/db/schema";
import { expireNoShows } from "@/lib/queue";

type Params = { params: Promise<{ gerai: string }> };

export async function POST(request: Request, { params }: Params) {
  const { gerai } = await params;
  const storeRows = await db.select().from(stores).where(eq(stores.code, gerai));
  const store = storeRows[0];
  if (!store) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  const body = await request.json().catch(() => ({ }));
  const token = String(body.token || "").trim();
  const action = String(body.action || "create");
  if (!token) return NextResponse.json({ error: "Token perangkat tidak valid" }, { status: 400 });

  await expireNoShows(store.id);

  const tickets = await db
    .select()
    .from(queueTickets)
    .where(eq(queueTickets.storeId, store.id))
    .orderBy(desc(queueTickets.id));
  const mine = tickets.find((t) => t.deviceToken === token && t.status === "in_room");
  if (!mine) {
    return NextResponse.json(
      { error: "Minta tukar hanya bisa dilakukan saat kamu berada di bilik" },
      { status: 400 }
    );
  }

  const swaps = await db
    .select()
    .from(swapRequests)
    .where(eq(swapRequests.ticketId, mine.id))
    .orderBy(desc(swapRequests.id));

  if (action === "cancel") {
    const requested = swaps.filter((s) => s.status === "requested");
    const swapId = body.swapId !== undefined ? Number(body.swapId) : null;
    const active =
      swapId !== null && Number.isInteger(swapId)
        ? requested.find((s) => s.id === swapId)
        : requested[0];
    if (!active) {
      return NextResponse.json(
        { error: "Tidak ada permintaan tukar yang bisa dibatalkan" },
        { status: 400 }
      );
    }
    await db
      .update(swapRequests)
      .set({ status: "cancelled" })
      .where(eq(swapRequests.id, active.id));
    return NextResponse.json({ ok: true });
  }

  if (action !== "create") {
    return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
  }

  const productId = Number(body.productId);
  const toProductIdRaw = body.toProductId;
  const toProductId =
    toProductIdRaw === undefined || toProductIdRaw === null || toProductIdRaw === ""
      ? null
      : Number(toProductIdRaw);
  const fromSize = String(body.fromSize || "").trim();
  const toSize = String(body.toSize || "").trim();
  const toColor = String(body.toColor || "").trim();

  if (!Number.isInteger(productId)) {
    return NextResponse.json({ error: "Produk asal wajib dipilih" }, { status: 400 });
  }
  if (!fromSize || !toSize || !toColor) {
    return NextResponse.json(
      { error: "Ukuran asal, ukuran tujuan, dan warna tujuan wajib diisi" },
      { status: 400 }
    );
  }

  const productList = await db.select().from(products);
  if (!productList.some((p) => p.id === productId)) {
    return NextResponse.json({ error: "Produk asal tidak ditemukan" }, { status: 400 });
  }
  if (toProductId !== null && !productList.some((p) => p.id === toProductId)) {
    return NextResponse.json({ error: "Produk pengganti tidak ditemukan" }, { status: 400 });
  }

  // Batas permintaan aktif per tiket = jumlah barang (item_count) pada tiket itu
  const activeSwaps = swaps.filter((s) => s.status === "requested" || s.status === "picked");
  const activeLimit = mine.itemCount ?? 0;
  if (activeSwaps.length >= activeLimit) {
    return NextResponse.json(
      { error: "Permintaan aktif sudah mencapai jumlah barang di bilik" },
      { status: 409 }
    );
  }

  // Tolak permintaan yang sama persis
  // Cek hanya swap dengan status requested atau picked
  let duplicate = false;
  for (const s of activeSwaps) {
    // Cek productId
    if (s.productId !== productId) continue;
    
    // Cek fromSize
    if (String(s.fromSize || "").trim().toLowerCase() !== fromSize.toLowerCase()) continue;
    
    // Cek toSize
    if (String(s.toSize || "").trim().toLowerCase() !== toSize.toLowerCase()) continue;
    
    // Cek toColor
    if (String(s.toColor || "").trim().toLowerCase() !== toColor.toLowerCase()) continue;
    
    // Cek toProductId dengan aturan khusus:
    // - Jika toProductId baru kosong/null, maka existing toProductId juga harus kosong/null
    // - Jika toProductId baru ada, maka existing toProductId harus sama persis
    const newIsEmpty = toProductId === null;
    const existingIsEmpty = s.toProductId === null;
    
    if (newIsEmpty && existingIsEmpty) {
      // Kedua kosong - dianggap duplicate
      duplicate = true;
      break;
    } else if (!newIsEmpty && !existingIsEmpty) {
      // Kedya ada, cek kesamaan nilai
      if (s.toProductId !== toProductId) continue;
      duplicate = true;
      break;
    } else {
      // Satu kosong satu tidak - lanjut ke swap berikutnya
      continue;
    }
  }

  if (duplicate) {
    return NextResponse.json(
      { error: "Permintaan yang sama masih diproses" },
      { status: 409 }
    );
  }

  await db.insert(swapRequests).values({
    ticketId: mine.id,
    productId,
    toProductId,
    fromSize,
    toSize,
    toColor,
    note: body.note ? String(body.note) : null,
    runnerId: null,
    status: "requested",
    requestedAt: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}