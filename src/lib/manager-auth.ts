import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

/** Mengembalikan NextResponse error bila bukan manajer; null bila boleh lanjut. */
export async function requireManager() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });
  if (session.role !== "manager") {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }
  return null;
}
