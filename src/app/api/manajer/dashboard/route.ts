import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { products, queueTickets, rooms, settings, stores, swapRequests, users } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";
import { jakartaDateKey } from "@/lib/jakarta";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function avgMinutes(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

function diffMinutes(startIso: string | null, endIso: string | null): number | null {
  if (!startIso || !endIso) return null;
  const a = new Date(startIso).getTime();
  const b = new Date(endIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return (b - a) / 60000;
}

function jakartaHour(iso: string): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date(iso))
  );
}

export async function GET(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const url = new URL(request.url);
  const today = jakartaDateKey();
  const dateParam = url.searchParams.get("date") || today;
  const date = DATE_RE.test(dateParam) ? dateParam : today;
  const storeCode = url.searchParams.get("store") || "all";

  const [storeRows, ticketRows, swapRows, roomRows, userRows, settingRows, productRows] =
    await Promise.all([
      db.select().from(stores).orderBy(asc(stores.id)),
      db.select().from(queueTickets),
      db.select().from(swapRequests),
      db.select().from(rooms),
      db.select().from(users),
      db.select().from(settings),
      db.select().from(products),
    ]);

  const scopeStores =
    storeCode === "all" ? storeRows : storeRows.filter((s) => s.code === storeCode);
  if (scopeStores.length === 0) {
    return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });
  }
  const storeIds = new Set(scopeStores.map((s) => s.id));
  const storeName = (id: number | null) => storeRows.find((s) => s.id === id)?.name ?? "-";

  const tickets = ticketRows.filter((t) => storeIds.has(t.storeId));
  const ticketById = new Map(ticketRows.map((t) => [t.id, t]));
  const swaps = swapRows.filter((s) => {
    const t = ticketById.get(s.ticketId);
    return t && storeIds.has(t.storeId);
  });

  const dateTickets = tickets.filter(
    (t) => t.createdAt && jakartaDateKey(new Date(t.createdAt)) === date
  );
  const dateSwaps = swaps.filter(
    (s) => s.requestedAt && jakartaDateKey(new Date(s.requestedAt)) === date
  );

  // Antrean aktif saat ini (snapshot) dalam cakupan gerai
  const activeQueueCount = tickets.filter(
    (t) => t.status === "waiting" || t.status === "called" || t.status === "in_room"
  ).length;

  // Rata-rata waktu antre: created_at -> called_at (tiket yang dibuat pada tanggal terpilih)
  const waitSamples = dateTickets
    .map((t) => diffMinutes(t.createdAt, t.calledAt))
    .filter((v): v is number => v !== null && v >= 0);

  // Lama pemakaian bilik: entered_at -> finished_at
  const sessionSamples = dateTickets
    .map((t) => diffMinutes(t.enteredAt, t.finishedAt))
    .filter((v): v is number => v !== null && v >= 0);

  // Jumlah antrean per jam (zona waktu Asia/Jakarta)
  const hourly = Array.from({ length: 24 }, () => 0);
  for (const t of dateTickets) {
    if (!t.createdAt) continue;
    const h = jakartaHour(t.createdAt);
    if (h >= 0 && h < 24) hourly[h] += 1;
  }
  let busiestHour: { hour: number; count: number } | null = null;
  hourly.forEach((count, hour) => {
    if (count > 0 && (!busiestHour || count > busiestHour.count)) busiestHour = { hour, count };
  });

  // Tiket tukar per status dan rata-rata waktu requested -> delivered
  const swapByStatus: Record<string, number> = {
    requested: 0,
    picked: 0,
    delivered: 0,
    unavailable: 0,
    cancelled: 0,
  };
  for (const s of dateSwaps) {
    const st = s.status || "requested";
    swapByStatus[st] = (swapByStatus[st] ?? 0) + 1;
  }
  const swapDurationSamples = dateSwaps
    .filter((s) => s.status === "delivered")
    .map((s) => diffMinutes(s.requestedAt, s.deliveredAt))
    .filter((v): v is number => v !== null && v >= 0);
  const avgSwapMinutes = avgMinutes(swapDurationSamples);

  // Produk yang paling sering ditukar (produk asal pada permintaan tukar tanggal terpilih)
  const productCounts = new Map<number, number>();
  for (const s of dateSwaps) {
    if (s.productId) productCounts.set(s.productId, (productCounts.get(s.productId) ?? 0) + 1);
  }
  const topProducts = Array.from(productCounts.entries())
    .map(([productId, count]) => ({
      productId,
      name: productRows.find((p) => p.id === productId)?.name ?? `Produk #${productId}`,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5);

  // Tiket aktif per runner (saat ini): jumlah swap requested/picked di gerai ÷ jumlah runner aktif
  const runnerLoads = scopeStores.map((s) => {
    const activeSwaps = swaps.filter((sw) => {
      if (sw.status !== "requested" && sw.status !== "picked") return false;
      return ticketById.get(sw.ticketId)?.storeId === s.id;
    }).length;
    const activeRunners = userRows.filter(
      (u) => u.role === "runner" && u.storeId === s.id && u.isActive === 1
    ).length;
    const threshold = settingRows.find((x) => x.storeId === s.id)?.ticketAlertThreshold ?? 5;
    const ratio = activeRunners > 0 ? Math.round((activeSwaps / activeRunners) * 10) / 10 : null;
    const exceeds =
      activeRunners === 0 ? activeSwaps > 0 : activeSwaps / activeRunners > threshold;
    return {
      storeId: s.id,
      storeCode: s.code,
      storeName: s.name,
      activeSwaps,
      activeRunners,
      ratio,
      threshold,
      exceeds,
    };
  });
  const alerts = runnerLoads.filter((r) => r.exceeds);

  return NextResponse.json({
    date,
    store: storeCode,
    today,
    stores: storeRows.map((s) => ({ code: s.code, name: s.name })),
    activeQueueCount,
    ticketsToday: dateTickets.length,
    avgWaitMinutes: avgMinutes(waitSamples),
    waitSamples: waitSamples.length,
    avgSessionMinutes: avgMinutes(sessionSamples),
    sessionSamples: sessionSamples.length,
    hourly,
    busiestHour,
    swapByStatus,
    avgSwapMinutes,
    swapDeliveredSamples: swapDurationSamples.length,
    topProducts,
    runnerLoads,
    alerts,
  });
}
