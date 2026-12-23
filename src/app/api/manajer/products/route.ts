import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { requireManager } from "@/lib/manager-auth";

export async function GET() {
  const denied = await requireManager();
  if (denied) return denied;
  const rows = await db.select().from(products).orderBy(asc(products.id));
  return NextResponse.json({ products: rows });
}

export async function POST(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const body = await request.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const category = String(body.category ?? "").trim();
  const rackLocation = String(body.rackLocation ?? "").trim().toUpperCase();
  if (!name) return NextResponse.json({ error: "Nama produk wajib diisi" }, { status: 400 });

  const inserted = await db
    .insert(products)
    .values({ name, category: category || null, rackLocation: rackLocation || null })
    .returning();
  return NextResponse.json({ ok: true, product: inserted[0] }, { status: 201 });
}
