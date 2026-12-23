import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { settings, stores } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";

export async function GET() {
  const denied = await requireManager();
  if (denied) return denied;

  const [storeRows, settingRows] = await Promise.all([
    db.select().from(stores).orderBy(asc(stores.id)),
    db.select().from(settings),
  ]);

  return NextResponse.json({
    stores: storeRows.map((s) => {
      const st = settingRows.find((x) => x.storeId === s.id);
      return {
        id: s.id,
        code: s.code,
        name: s.name,
        settings: st
          ? {
              maxItemsPerSession: st.maxItemsPerSession,
              avgSessionMinutes: st.avgSessionMinutes,
              noShowMinutes: st.noShowMinutes,
              ticketAlertThreshold: st.ticketAlertThreshold,
            }
          : {
              maxItemsPerSession: 3,
              avgSessionMinutes: 8,
              noShowMinutes: 10,
              ticketAlertThreshold: 5,
            },
      };
    }),
  });
}

export async function PATCH(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const body = await request.json().catch(() => ({}));
  const storeId = Number(body.storeId);
  if (!Number.isInteger(storeId)) {
    return NextResponse.json({ error: "Gerai wajib dipilih" }, { status: 400 });
  }
  const storeRows = await db.select().from(stores).where(eq(stores.id, storeId));
  if (!storeRows[0]) return NextResponse.json({ error: "Gerai tidak ditemukan" }, { status: 404 });

  const rules: Array<{ key: string; label: string; min: number; max: number }> = [
    { key: "maxItemsPerSession", label: "Batas barang per sesi", min: 1, max: 20 },
    { key: "avgSessionMinutes", label: "Rata-rata lama sesi (menit)", min: 1, max: 120 },
    { key: "noShowMinutes", label: "Batas waktu no-show (menit)", min: 1, max: 120 },
    { key: "ticketAlertThreshold", label: "Ambang tiket aktif per runner", min: 1, max: 100 },
  ];

  const values: Record<string, number> = {};
  for (const r of rules) {
    const n = Number(body[r.key]);
    if (!Number.isInteger(n) || n < r.min || n > r.max) {
      return NextResponse.json(
        { error: `${r.label} harus angka bulat ${r.min} sampai ${r.max}` },
        { status: 400 }
      );
    }
    values[r.key] = n;
  }

  const existing = await db.select().from(settings).where(eq(settings.storeId, storeId));
  if (existing[0]) {
    await db
      .update(settings)
      .set({
        maxItemsPerSession: values.maxItemsPerSession,
        avgSessionMinutes: values.avgSessionMinutes,
        noShowMinutes: values.noShowMinutes,
        ticketAlertThreshold: values.ticketAlertThreshold,
      })
      .where(eq(settings.storeId, storeId));
  } else {
    await db.insert(settings).values({
      storeId,
      maxItemsPerSession: values.maxItemsPerSession,
      avgSessionMinutes: values.avgSessionMinutes,
      noShowMinutes: values.noShowMinutes,
      ticketAlertThreshold: values.ticketAlertThreshold,
    });
  }

  return NextResponse.json({ ok: true });
}
