"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";

type Swap = {
  id: number;
  status: string;
  ticketNumber: string;
  roomCode: string;
  productName: string;
  productRack: string;
  toProductName: string | null;
  toProductRack: string | null;
  fromSize: string | null;
  toSize: string | null;
  toColor: string | null;
  requestedAt: string | null;
  pickedAt: string | null;
  deliveredAt: string | null;
};

type RunnerData = {
  store: { code: string; name: string };
  active: Swap[];
  recent: Swap[];
};

const STATUS_CLS: Record<string, string> = {
  requested: "bg-[#FCEBC8] text-[#7A5200]",
  picked: "bg-[#FCEBC8] text-[#7A5200]",
  delivered: "bg-[#DDF1E4] text-[#1B6B3A]",
  unavailable: "bg-[#E0E0E0] text-[#666666]",
  cancelled: "bg-[#E0E0E0] text-[#666666]",
};
const STATUS_TEXT: Record<string, string> = {
  requested: "Diminta",
  picked: "Diambil",
  delivered: "Diantar",
  unavailable: "Tidak tersedia",
  cancelled: "Dibatalkan",
};

export default function RunnerPage() {
  const params = useParams<{ gerai: string }>();
  const gerai = params.gerai;
  const [data, setData] = useState<RunnerData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/runner/${gerai}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal memuat tiket tukar");
      else {
        setError(null);
        setData(json);
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    }
  }, [gerai]);

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load]);

  const act = async (swapId: number, action: string) => {
    setBusyId(swapId);
    setError(null);
    try {
      const res = await fetch(`/api/runner/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ swapId, action }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Aksi gagal");
      await load();
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Beranda</Link>
          <LogoutButton />
        </div>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3">Panel Runner</h1>
        <p className="text-[13px] text-[#666666] mb-7">
          {data?.store.name || gerai} · Data simulasi · Diperbarui tiap 5 detik
        </p>

        {error && <div className="bg-white border border-[#D90000] text-[#D90000] text-sm font-medium p-4 mb-4" role="alert">{error}</div>}

        <section className="mb-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-3">
            Tiket Aktif ({data?.active.length ?? 0})
          </h2>
          <div className="space-y-3">
            {data && data.active.length === 0 && (
              <p className="bg-white p-5 border border-[#E0E0E0] text-[15px] text-[#666666]">
                Belum ada tiket tukar aktif.
              </p>
            )}
            {data?.active.map((s) => (
              <div key={s.id} className="bg-white p-4 border border-[#E0E0E0]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xl font-extrabold text-[#1B1B1B]">{s.ticketNumber}</p>
                    <p className="text-[13px] text-[#666666]">Bilik {s.roomCode}</p>
                  </div>
                  <span className={`shrink-0 text-[10px] px-2 py-1 font-semibold uppercase tracking-[0.1em] ${STATUS_CLS[s.status]}`}>
                    {STATUS_TEXT[s.status]}
                  </span>
                </div>

                <div className="mt-3 text-[13px] space-y-2">
                  <p>
                    <span className="text-[#666666]">Produk asal:</span>{" "}
                    <span className="font-semibold text-[#1B1B1B]">{s.productName}</span>{" "}
                    <span className="text-[#666666]">· rak {s.productRack}</span>
                  </p>
                  <p>
                    <span className="text-[#666666]">Tujuan:</span>{" "}
                    <span className="font-semibold text-[#1B1B1B]">
                      {s.fromSize} → {s.toSize}, warna {s.toColor}
                    </span>
                  </p>
                  {s.toProductName && (
                    <p>
                      <span className="text-[#666666]">Ganti produk:</span>{" "}
                      <span className="font-semibold text-[#1B1B1B]">{s.toProductName}</span>{" "}
                      <span className="text-[#666666]">· rak {s.toProductRack}</span>
                    </p>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {s.status === "requested" && (
                    <button
                      onClick={() => act(s.id, "pickup")}
                      disabled={busyId === s.id}
                      className="min-h-12 py-2 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-60"
                    >
                      {busyId === s.id ? "Memproses..." : "Ambil"}
                    </button>
                  )}
                  {s.status === "picked" && (
                    <button
                      onClick={() => act(s.id, "deliver")}
                      disabled={busyId === s.id}
                      className="min-h-12 py-2 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-60"
                    >
                      {busyId === s.id ? "Memproses..." : "Antar"}
                    </button>
                  )}
                  <button
                    onClick={() => act(s.id, "unavailable")}
                    disabled={busyId === s.id}
                    className="min-h-12 py-2 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-60"
                  >
                    Tidak tersedia
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {data && data.recent.length > 0 && (
          <section>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-3">Terbaru</h2>
            <div className="space-y-3">
              {data.recent.map((s) => (
                <div key={s.id} className="bg-white p-4 border border-[#E0E0E0]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#1B1B1B]">{s.ticketNumber} · {s.productName}</p>
                    <span className={`shrink-0 text-[10px] px-2 py-1 font-semibold uppercase tracking-[0.1em] ${STATUS_CLS[s.status] || ""}`}>
                      {STATUS_TEXT[s.status] || s.status}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#666666] mt-1">
                    Bilik {s.roomCode} · {s.fromSize} → {s.toSize}, {s.toColor}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
