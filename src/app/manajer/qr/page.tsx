"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import LogoutButton from "@/components/LogoutButton";
import ManajerNav from "@/components/ManajerNav";

type Store = { id: number; code: string; name: string; city: string | null };

export default function QrPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [qr, setQr] = useState<Record<string, string>>({});
  const [origin, setOrigin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/manajer/stores", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memuat gerai");
        return;
      }
      setStores(json.stores);
      const base = window.location.origin;
      setOrigin(base);
      const next: Record<string, string> = {};
      for (const s of json.stores as Store[]) {
        next[s.code] = await QRCode.toDataURL(`${base}/g/${s.code}/antrean`, {
          width: 280,
          margin: 1,
        });
      }
      setQr(next);
    } catch {
      setError("Tidak dapat terhubung ke server");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="min-h-screen bg-white p-4">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between print:hidden">
          <Link href="/manajer" className="text-sm text-gray-500">← Dashboard Manajer</Link>
          <LogoutButton />
        </div>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2 mb-1 print:hidden">Cetak QR Pintu Fitting Room</h1>
        <p className="text-sm text-gray-600 mb-4 print:hidden">
          Tempel QR di pintu fitting room. Pelanggan memindai untuk mengambil nomor antrean. Data simulasi.
        </p>

        <div className="print:hidden">
          <ManajerNav />
        </div>

        {error && <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-4 print:hidden">{error}</div>}

        <div className="mb-4 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-12 px-4 bg-[#D90000] text-white rounded-lg font-medium"
          >
            Cetak QR
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {stores.map((s) => {
            const url = `${origin}/g/${s.code}/antrean`;
            return (
              <section
                key={s.id}
                className="border border-[#E1E4EA] rounded-[14px] p-4 text-center break-inside-avoid"
              >
                <p className="font-semibold text-[#14171F]">{s.name}</p>
                <p className="text-xs text-gray-500 mb-2">Gerai {s.code}</p>
                {qr[s.code] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr[s.code]} alt={`QR ambil antrean ${s.name}`} width={280} height={280} className="mx-auto" />
                ) : (
                  <div className="h-64 flex items-center justify-center text-sm text-gray-400">Menyiapkan QR...</div>
                )}
                <p className="text-xs text-gray-600 mt-2 break-all">{url}</p>
                <p className="text-xs text-gray-500 mt-1">Pindai untuk mengambil nomor antrean</p>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
