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
  unavailable: "bg-[#E1E4EA] text-gray-700",
  cancelled: "bg-[#E1E4EA] text-gray-600",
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
    <main className="min-h-screen bg-[#F5F5F5] p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm text-gray-500">← Beranda</Link>
          <LogoutButton />
        </div>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2">Panel Runner</h1>
        <p className="text-sm text-gray-600 mb-6">
          {data?.store.name || gerai} · Data simulasi · Diperbarui tiap 5 detik
        </p>

        {error && <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-4" role="alert">{error}</div>}

        <section className="mb-8">
          <h2 className="text-sm font-medium text-gray-600 mb-2">
            Tiket Aktif ({data?.active.length ?? 0})
          </h2>
          <div className="space-y-3">
            {data && data.active.length === 0 && (
              <p className="bg-white p-4 rounded-[14px] border border-[#E1E4EA] text-sm text-gray-500">
                Belum ada tiket tukar aktif.
              </p>
            )}
            {data?.active.map((s) => (
              <div key={s.id} className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-xl text-[#14171F]">{s.ticketNumber}</p>
                    <p className="text-sm text-gray-600">Bilik {s.roomCode}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded font-medium ${STATUS_CLS[s.status]}`}>
                    {STATUS_TEXT[s.status]}
                  </span>
                </div>

                <div className="mt-3 text-sm space-y-1">
                  <p>
                    <span className="text-gray-500">Produk asal:</span>{" "}
                    <span className="font-medium">{s.productName}</span>{" "}
                    <span className="text-gray-500">· rak {s.productRack}</span>
                  </p>
                  <p>
                    <span className="text-gray-500">Tujuan:</span>{" "}
                    <span className="font-medium">
                      {s.fromSize} → {s.toSize}, warna {s.toColor}
                    </span>
                  </p>
                  {s.toProductName && (
                    <p>
                      <span className="text-gray-500">Ganti produk:</span>{" "}
                      <span className="font-medium">{s.toProductName}</span>{" "}
                      <span className="text-gray-500">· rak {s.toProductRack}</span>
                    </p>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  {s.status === "requested" && (
                    <button
                      onClick={() => act(s.id, "pickup")}
                      disabled={busyId === s.id}
                      className="min-h-12 bg-[#D90000] text-white rounded-lg font-medium disabled:opacity-60"
                    >
                      {busyId === s.id ? "Memproses..." : "Ambil"}
                    </button>
                  )}
                  {s.status === "picked" && (
                    <button
                      onClick={() => act(s.id, "deliver")}
                      disabled={busyId === s.id}
                      className="min-h-12 bg-[#1B6B3A] text-white rounded-lg font-medium disabled:opacity-60"
                    >
                      {busyId === s.id ? "Memproses..." : "Antar"}
                    </button>
                  )}
                  <button
                    onClick={() => act(s.id, "unavailable")}
                    disabled={busyId === s.id}
                    className="min-h-12 border border-[#E1E4EA] bg-white rounded-lg font-medium disabled:opacity-60"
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
            <h2 className="text-sm font-medium text-gray-600 mb-2">Terbaru</h2>
            <div className="space-y-2">
              {data.recent.map((s) => (
                <div key={s.id} className="bg-white p-3 rounded-lg border border-[#E1E4EA]">
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{s.ticketNumber} · {s.productName}</p>
                    <span className={`text-xs px-2 py-1 rounded font-medium ${STATUS_CLS[s.status] || ""}`}>
                      {STATUS_TEXT[s.status] || s.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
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
