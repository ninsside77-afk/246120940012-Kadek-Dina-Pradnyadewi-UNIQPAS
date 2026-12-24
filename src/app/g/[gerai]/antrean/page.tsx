"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

const GERAI_NAMES: Record<string, string> = {
  "living-world": "Living World Denpasar",
  "icon-bali": "Icon Bali Mall",
  beachwalk: "Beachwalk",
};

type Ticket = {
  id: number;
  number: string;
  status: string;
  itemCount: number;
  roomCode: string | null;
  position: number;
  estimateMinutes: number;
  calledMessage: string | null;
};

export default function AntreanPage() {
  const params = useParams<{ gerai: string }>();
  const gerai = params.gerai;
  const geraiName = GERAI_NAMES[gerai] ?? gerai;
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [maxItems, setMaxItems] = useState(3);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const key = `queue_token_${gerai}`;
    let t = localStorage.getItem(key);
    if (!t) {
      t = "TOKEN-" + Math.random().toString(36).slice(2, 11).toUpperCase();
      localStorage.setItem(key, t);
    }
    setToken(t);
  }, [gerai]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`/api/queue/${gerai}?token=${encodeURIComponent(token)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memuat data");
      } else {
        setTicket(data.ticket);
        setMaxItems(data.maxItems ?? 3);
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setLoading(false);
    }
  }, [gerai, token]);

  useEffect(() => {
    if (!token) return;
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [token, load]);

  // Redirect ke halaman status jika tiket aktif sudah ada
  useEffect(() => {
    if (ticket && ["waiting", "called", "in_room"].includes(ticket.status)) {
      router.replace(`/g/${gerai}/status`);
    }
  }, [ticket, gerai, router]);

  const take = async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/queue/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action: "take" }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Gagal mengambil antrean");
      else {
        setTicket(data.ticket);
        setMaxItems(data.maxItems ?? 3);
        router.replace(`/g/${gerai}/status`);
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/queue/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action: "cancel" }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Gagal membatalkan");
      else setTicket(null);
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-md mx-auto">
        <Link href="/" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Beranda</Link>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3 mb-2">
          Ambil Nomor Antrean
        </h1>
        <p className="text-[13px] text-[#666666] mb-7">Gerai: <span className="font-semibold text-[#1B1B1B]">{geraiName}</span></p>

        {error && (
          <div className="bg-white border border-[#D90000] text-[#D90000] text-sm font-medium p-4 mb-4" role="alert">{error}</div>
        )}

        {loading && (
          <div className="bg-white p-6 border border-[#E0E0E0]">Memuat...</div>
        )}

        {!loading && !ticket && (
          <div className="bg-white p-6 border border-[#E0E0E0] mb-5">
            <p className="text-[17px] font-bold text-[#1B1B1B] mb-2">Belum punya nomor antrean</p>
            <p className="text-[15px] leading-relaxed text-[#666666]">
              Tekan tombol di bawah untuk mengambil nomor. Kamu bisa memantau posisi dari HP sambil melihat-lihat.
            </p>
          </div>
        )}



        {!loading && !ticket && (
          <button
            onClick={take}
            disabled={busy}
            className="w-full h-12 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.12em] hover:bg-[#BC0000] disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Ambil Nomor Antrean"}
          </button>
        )}

        {!loading && ticket && ticket.status === "waiting" && (
          <button
            onClick={cancel}
            disabled={busy}
            className="w-full h-12 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.12em] disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Batalkan Antrean"}
          </button>
        )}

        <p className="mt-7 text-center text-[13px] text-[#666666]">
          Maksimal {maxItems} barang per sesi.
        </p>
      </div>
    </main>
  );
}
