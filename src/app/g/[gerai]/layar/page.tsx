"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";

type DisplayData = {
  store: { code: string; name: string };
  current: { number: string; roomCode: string; status: string } | null;
  nextThree: { number: string }[];
};

export default function LayarPage() {
  const params = useParams<{ gerai: string }>();
  const gerai = params.gerai;
  const [data, setData] = useState<DisplayData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/display/${gerai}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal memuat");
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

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#666666]">
          Layar Antrean · {data?.store.name || gerai}
        </p>

        {error && <p className="mt-5 text-[15px] font-semibold text-[#D90000]">{error}</p>}

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="w-full text-center border-2 border-[#1B1B1B] p-5 sm:p-8">
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-[#666666] mb-3">SEDANG DIPANGGIL</p>
            {data?.current ? (
              <>
                <p className="w-full text-center text-[clamp(3rem,18vw,6rem)] leading-none font-extrabold text-[#D90000] tracking-tight whitespace-nowrap">
                  {data.current.number}
                </p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#1B1B1B] mt-4">Bilik {data.current.roomCode}</p>
              </>
            ) : (
              <p className="text-4xl font-bold text-[#E0E0E0] py-16">-</p>
            )}
          </div>

          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-[#666666] mb-3">BERIKUTNYA</p>
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="border border-[#E0E0E0] p-4 text-center">
                  <p className="text-2xl sm:text-4xl font-extrabold text-[#1B1B1B] whitespace-nowrap">
                    {data?.nextThree[i]?.number ?? "-"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">Diperbarui otomatis setiap 5 detik.</p>
      </div>
    </main>
  );
}
