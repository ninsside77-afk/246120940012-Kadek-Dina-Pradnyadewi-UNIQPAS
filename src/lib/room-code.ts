/**
 * Validasi kode bilik: angka bulat 1 sampai 12.
 * Mengembalikan kode kanonik (string tanpa nol di depan) atau pesan error.
 */
export function parseRoomCode(input: unknown): { ok: true; code: string } | { ok: false; error: string } {
  const error = "Kode bilik harus angka bulat 1 sampai 12";
  if (typeof input === "number") {
    if (!Number.isInteger(input) || input < 1 || input > 12) return { ok: false, error };
    return { ok: true, code: String(input) };
  }
  const raw = String(input ?? "").trim();
  if (!/^(?:[1-9]|1[0-2])$/.test(raw)) return { ok: false, error };
  return { ok: true, code: raw };
}
