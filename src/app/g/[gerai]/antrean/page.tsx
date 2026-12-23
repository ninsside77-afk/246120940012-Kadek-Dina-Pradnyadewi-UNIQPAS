"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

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
    <main className="min-h-screen bg-[#F5F5F5] p-4">
      <div className="max-w-md mx-auto">
        <Link href="/" className="text-sm text-gray-500">← Beranda</Link>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2 mb-1">
          Ambil Nomor Antrean
        </h1>
        <p className="text-gray-600 mb-6 text-sm">Gerai: <span className="font-medium">{gerai}</span> · Data simulasi</p>

        {error && (
          <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-4" role="alert">{error}</div>
        )}

        {loading && (
          <div className="bg-white p-6 rounded-[14px] border border-[#E1E4EA]">Memuat...</div>
        )}

        {!loading && !ticket && (
          <div className="bg-white p-6 rounded-[14px] border border-[#E1E4EA] mb-4">
            <p className="text-[#14171F] font-medium mb-2">Belum punya nomor antrean</p>
            <p className="text-sm text-gray-600">
              Tekan tombol di bawah untuk mengambil nomor. Kamu bisa memantau posisi dari HP sambil melihat-lihat.
            </p>
          </div>
        )}

        {!loading && ticket && (
          <div className="bg-white p-6 rounded-[14px] border border-[#E1E4EA] mb-4">
            <p className="text-sm text-gray-600 mb-1">Nomor antrean kamu</p>
            <p className="text-5xl font-bold text-[#D90000] tracking-tight">{ticket.number}</p>
            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs px-2 py-1 rounded bg-[#FCEBC8] text-[#7A5200] font-medium">
                {ticket.status === "waiting" ? "Menunggu" : ticket.status === "called" ? "Dipanggil" : "Di bilik"}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="bg-[#F5F5F5] rounded-lg p-3">
                <p className="text-gray-500">Posisi</p>
                <p className="text-xl font-semibold">{ticket.status === "waiting" ? ticket.position : "-"}</p>
              </div>
              <div className="bg-[#F5F5F5] rounded-lg p-3">
                <p className="text-gray-500">Estimasi</p>
                <p className="text-xl font-semibold">{ticket.estimateMinutes} menit</p>
              </div>
            </div>
            <Link
              href={`/g/${gerai}/status`}
              className="mt-4 flex items-center justify-center min-h-12 w-full bg-[#D90000] text-white rounded-lg font-medium"
            >
              Lihat Status Antrean
            </Link>
          </div>
        )}

        {!loading && !ticket && (
          <button
            onClick={take}
            disabled={busy}
            className="w-full min-h-12 bg-[#D90000] text-white rounded-lg font-medium hover:bg-[#BC0000] disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Ambil Nomor Antrean"}
          </button>
        )}

        {!loading && ticket && ticket.status === "waiting" && (
          <button
            onClick={cancel}
            disabled={busy}
            className="w-full min-h-12 border border-[#E1E4EA] bg-white rounded-lg font-medium text-[#14171F] disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Batalkan Antrean"}
          </button>
        )}

        <p className="mt-6 text-center text-sm text-gray-600">
          Maksimal {maxItems} barang per sesi.
        </p>
      </div>
    </main>
  );
}
