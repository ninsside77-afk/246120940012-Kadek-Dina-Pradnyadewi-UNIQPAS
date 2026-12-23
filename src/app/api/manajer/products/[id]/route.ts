import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { products, swapRequests } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const productId = Number(id);
  const rows = await db.select().from(products).where(eq(products.id, productId));
  if (!rows[0]) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const category = String(body.category ?? "").trim();
  const rackLocation = String(body.rackLocation ?? "").trim().toUpperCase();
  if (!name) return NextResponse.json({ error: "Nama produk wajib diisi" }, { status: 400 });

  await db
    .update(products)
    .set({ name, category: category || null, rackLocation: rackLocation || null })
    .where(eq(products.id, productId));
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const denied = await requireManager();
  if (denied) return denied;

  const { id } = await params;
  const productId = Number(id);
  const rows = await db.select().from(products).where(eq(products.id, productId));
  if (!rows[0]) return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });

  const used = await db
    .select()
    .from(swapRequests)
    .where(or(eq(swapRequests.productId, productId), eq(swapRequests.toProductId, productId)));
  if (used.length > 0) {
    return NextResponse.json(
      { error: "Produk tidak dapat dihapus karena sudah dipakai di riwayat tiket tukar" },
      { status: 409 }
    );
  }

  await db.delete(products).where(eq(products.id, productId));
  return NextResponse.json({ ok: true });
}
