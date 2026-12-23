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
    <main className="min-h-screen bg-white p-6">
      <div className="max-w-5xl mx-auto">
        <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">
          Layar Antrean · {data?.store.name || gerai} · Data simulasi
        </p>

        {error && <p className="mt-4 text-red-700">{error}</p>}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="text-center border border-[#E1E4EA] rounded-2xl p-6">
            <p className="text-lg text-gray-500 mb-2">SEDANG DIPANGGIL</p>
            {data?.current ? (
              <>
                <p className="text-[140px] leading-none font-extrabold text-[#D90000] tracking-tight">
                  {data.current.number}
                </p>
                <p className="text-3xl font-bold text-[#14171F] mt-4">Bilik {data.current.roomCode}</p>
              </>
            ) : (
              <p className="text-4xl font-bold text-gray-300 py-16">-</p>
            )}
          </div>

          <div>
            <p className="text-lg text-gray-500 mb-3">BERIKUTNYA</p>
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="border border-[#E1E4EA] rounded-xl p-4 text-center">
                  <p className="text-4xl font-bold text-[#14171F]">
                    {data?.nextThree[i]?.number ?? "-"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-6 text-sm text-gray-500">Diperbarui otomatis setiap 5 detik.</p>
      </div>
    </main>
  );
}
