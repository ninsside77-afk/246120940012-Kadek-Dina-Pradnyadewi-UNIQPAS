import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { queueTickets, rooms, settings, swapRequests } from "@/db/schema";
import { jakartaDateKey } from "@/lib/jakarta";

/**
 * No-show dihitung saat data dibaca (PRD bagian 6 & 14):
 * tiket `called` yang tidak menjadi `in_room` dalam `no_show_minutes`
 * diubah menjadi `no_show` dan biliknya kembali `available`.
 */
export async function expireNoShows(storeId: number): Promise<number> {
  const settingRows = await db.select().from(settings).where(eq(settings.storeId, storeId));
  const limitMinutes = settingRows[0]?.noShowMinutes ?? 10;

  const called = await db
    .select()
    .from(queueTickets)
    .where(and(eq(queueTickets.storeId, storeId), eq(queueTickets.status, "called")));

  let expired = 0;
  const now = Date.now();
  for (const t of called) {
    if (!t.calledAt) continue;
    const calledMs = new Date(t.calledAt).getTime();
    if (Number.isNaN(calledMs)) continue;
    if (now - calledMs > limitMinutes * 60 * 1000) {
      await db
        .update(queueTickets)
        .set({ status: "no_show" })
        .where(eq(queueTickets.id, t.id));
      if (t.roomId !== null) {
        // kosongkan bilik hanya jika tidak ada tiket aktif lain di bilik itu
        const others = await db
          .select()
          .from(queueTickets)
          .where(eq(queueTickets.roomId, t.roomId!));
        const stillUsed = others.some(
          (o) => o.id !== t.id && (o.status === "called" || o.status === "in_room")
        );
        if (!stillUsed) {
          await db
            .update(rooms)
            .set({ status: "available" })
            .where(eq(rooms.id, t.roomId!));
        }
      }
      expired++;
    }
  }
  return expired;
}

/**
 * Expired tickets dihitung saat data dibaca (PRD bagian 6 & 14):
 * tiket `waiting`, `called`, `in_room` yang tanggal createdAtnya
 * sebelum hari ini (zona waktu Asia/Jakarta) diubah menjadi `cancelled`,
 * biliknya kembali `available`, dan permintaan tukar yang belum selesai dibatalkan.
 */
export async function expireOldTickets(storeId: number): Promise<number> {
  const todayKey = jakartaDateKey();
  const oldTickets = await db
    .select()
    .from(queueTickets)
    .where(
      and(
        eq(queueTickets.storeId, storeId),
        sql`${queueTickets.status} IN ('waiting', 'called', 'in_room')`
      )
    );
  let expired = 0;
  for (const t of oldTickets) {
    if (!t.createdAt) continue;
    const createdKey = jakartaDateKey(new Date(t.createdAt));
    if (createdKey < todayKey) {
      // Tandai tiket sebagai cancelled
      await db
        .update(queueTickets)
        .set({ status: "cancelled", finishedAt: new Date().toISOString() })
        .where(eq(queueTickets.id, t.id));

      // Kembalikan bilik ke available jika tidak ada tiket aktif lain di bilik itu
      const roomIdVal = t.roomId;
      if (roomIdVal !== null) {
        const roomTickets = await db
          .select()
          .from(queueTickets)
          .where(eq(queueTickets.roomId, roomIdVal));
        const hasActive = roomTickets.filter(
          (o) => o.id !== t.id && (o.status === "waiting" || o.status === "called" || o.status === "in_room")
        ).length > 0;
        if (!hasActive) {
          await db
            .update(rooms)
            .set({ status: "available" })
            .where(eq(rooms.id, roomIdVal));
        }
      }

      // Batalkan permintaan tukar yang masih pending untuk tiket ini
      await db
        .update(swapRequests)
        .set({ status: "cancelled" })
        .where(eq(swapRequests.ticketId, t.id));

      expired++;
    }
  }
  return expired;
}

export function activeStatuses() {
  return ["waiting", "called", "in_room"] as const;
}

export function isActive(status: string) {
  return status === "waiting" || status === "called" || status === "in_room";
}