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
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between print:hidden">
          <Link href="/manajer" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Dashboard Manajer</Link>
          <LogoutButton />
        </div>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3 mb-2 print:hidden">Cetak QR Pintu Fitting Room</h1>
        <p className="text-[13px] text-[#666666] mb-5 print:hidden">
          Tempel QR di pintu fitting room. Pelanggan memindai untuk mengambil nomor antrean. Data simulasi.
        </p>

        <div className="print:hidden">
          <ManajerNav />
        </div>

        {error && <div className="bg-white border border-[#D90000] text-[#D90000] text-[13px] font-semibold p-4 mb-4 print:hidden">{error}</div>}

        <div className="mb-6 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-12 px-5 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em]"
          >
            Cetak QR
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {stores.map((s) => {
            const url = `${origin}/g/${s.code}/antrean`;
            return (
              <section
                key={s.id}
                className="border border-[#E0E0E0] p-5 text-center break-inside-avoid"
              >
                <p className="text-[15px] font-bold text-[#1B1B1B]">{s.name}</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-3">Gerai {s.code}</p>
                {qr[s.code] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr[s.code]} alt={`QR ambil antrean ${s.name}`} width={280} height={280} className="mx-auto" />
                ) : (
                  <div className="h-64 flex items-center justify-center text-[13px] text-[#666666]">Menyiapkan QR...</div>
                )}
                <p className="text-[12px] text-[#666666] mt-3 break-all">{url}</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mt-2">Pindai untuk mengambil nomor antrean</p>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
