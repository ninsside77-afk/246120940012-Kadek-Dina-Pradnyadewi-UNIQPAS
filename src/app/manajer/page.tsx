"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import ManajerNav from "@/components/ManajerNav";

type RunnerLoad = {
  storeId: number;
  storeCode: string;
  storeName: string;
  activeSwaps: number;
  activeRunners: number;
  ratio: number | null;
  threshold: number;
  exceeds: boolean;
};

type DashboardData = {
  date: string;
  store: string;
  today: string;
  stores: Array<{ code: string; name: string }>;
  activeQueueCount: number;
  ticketsToday: number;
  avgWaitMinutes: number | null;
  waitSamples: number;
  avgSessionMinutes: number | null;
  sessionSamples: number;
  hourly: number[];
  busiestHour: { hour: number; count: number } | null;
  swapByStatus: Record<string, number>;
  avgSwapMinutes: number | null;
  swapDeliveredSamples: number;
  topProducts: Array<{ productId: number; name: string; count: number }>;
  runnerLoads: RunnerLoad[];
  alerts: RunnerLoad[];
};

const SWAP_STATUS: Array<{ key: string; label: string; cls: string }> = [
  { key: "requested", label: "Diminta", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  { key: "picked", label: "Diambil", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  { key: "delivered", label: "Diantar", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  { key: "unavailable", label: "Tidak tersedia", cls: "bg-[#E1E4EA] text-gray-700" },
  { key: "cancelled", label: "Dibatalkan", cls: "bg-[#E1E4EA] text-gray-600" },
];

function fmtMinutes(v: number | null): string {
  if (v === null) return "—";
  return `${String(v).replace(".", ",")} menit`;
}

export default function ManajerDashboardPage() {
  const [today] = useState(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date())
  );
  const [date, setDate] = useState(today);
  const [store, setStore] = useState("all");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/manajer/dashboard?date=${encodeURIComponent(date)}&store=${encodeURIComponent(store)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal memuat dashboard");
      else setData(json);
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setLoading(false);
    }
  }, [date, store]);

  useEffect(() => {
    load();
  }, [load]);

  const maxHour = data ? Math.max(...data.hourly, 1) : 1;

  return (
    <main className="min-h-screen bg-[#F5F5F5] p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm text-gray-500">← Beranda</Link>
          <LogoutButton />
        </div>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2 mb-1">Dashboard Manajer</h1>
        <p className="text-sm text-gray-600 mb-4">Data simulasi · Ringkasan antrean dan tiket tukar</p>

        <ManajerNav />

        <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA] mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="filter-date" className="block text-xs text-gray-500 mb-1">Tanggal</label>
            <input
              id="filter-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || today)}
              className="min-h-12 border border-[#E1E4EA] rounded-lg px-3"
            />
          </div>
          <div>
            <label htmlFor="filter-store" className="block text-xs text-gray-500 mb-1">Gerai</label>
            <select
              id="filter-store"
              value={store}
              onChange={(e) => setStore(e.target.value)}
              className="min-h-12 border border-[#E1E4EA] rounded-lg px-3 bg-white"
            >
              <option value="all">Semua gerai</option>
              {(data?.stores ?? []).map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </select>
          </div>
          {loading && <span className="text-sm text-gray-500">Memuat...</span>}
        </div>

        {error && <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-4" role="alert">{error}</div>}

        {data && (
          <div className="space-y-4">
            {data.alerts.length > 0 && (
              <div className="bg-[#FCEBC8] border border-[#7A5200] text-[#7A5200] p-4 rounded-[14px]" role="alert">
                <p className="font-semibold mb-1">Peringatan: tiket tukar menumpuk</p>
                {data.alerts.map((a) => (
                  <p key={a.storeId} className="text-sm">
                    {a.storeName}: {a.activeSwaps} tiket aktif ÷ {a.activeRunners} runner aktif
                    {a.ratio !== null ? ` = ${String(a.ratio).replace(".", ",")} tiket per runner` : ""} — melebihi ambang {a.threshold}.
                  </p>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <p className="text-xs text-gray-500">Antrean aktif (saat ini)</p>
                <p className="text-3xl font-bold text-[#14171F]">{data.activeQueueCount}</p>
              </div>
              <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <p className="text-xs text-gray-500">Antrean dibuat pada tanggal ini</p>
                <p className="text-3xl font-bold text-[#14171F]">{data.ticketsToday}</p>
              </div>
              <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <p className="text-xs text-gray-500">Rata-rata waktu antre</p>
                <p className="text-2xl font-bold text-[#14171F]">{fmtMinutes(data.avgWaitMinutes)}</p>
                <p className="text-xs text-gray-500">dari {data.waitSamples} tiket dipanggil</p>
              </div>
              <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <p className="text-xs text-gray-500">Rata-rata lama pemakaian bilik</p>
                <p className="text-2xl font-bold text-[#14171F]">{fmtMinutes(data.avgSessionMinutes)}</p>
                <p className="text-xs text-gray-500">dari {data.sessionSamples} sesi selesai</p>
              </div>
              <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <p className="text-xs text-gray-500">Rata-rata waktu tiket tukar</p>
                <p className="text-2xl font-bold text-[#14171F]">{fmtMinutes(data.avgSwapMinutes)}</p>
                <p className="text-xs text-gray-500">Diminta → Diantar · {data.swapDeliveredSamples} tiket</p>
              </div>
            </div>

            <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                <h2 className="font-semibold text-[#14171F]">Jumlah antrean per jam</h2>
                <p className="text-sm text-gray-600">
                  {data.busiestHour
                    ? `Jam tersibuk: ${String(data.busiestHour.hour).padStart(2, "0")}.00 (${data.busiestHour.count} antrean)`
                    : "Belum ada antrean pada tanggal ini"}
                </p>
              </div>
              <div className="grid grid-cols-12 gap-1" role="img" aria-label="Grafik batang jumlah antrean per jam">
                {data.hourly.map((count, hour) => {
                  const isBusiest = data.busiestHour?.hour === hour;
                  const height = count > 0 ? Math.max(8, Math.round((count / maxHour) * 100)) : 2;
                  return (
                    <div key={hour} className="flex flex-col items-center gap-1">
                      <div className="h-24 w-full flex items-end">
                        <div
                          className={`w-full rounded-t ${isBusiest ? "bg-[#D90000]" : count > 0 ? "bg-[#14171F]/70" : "bg-[#E1E4EA]"}`}
                          style={{ height: `${height}%` }}
                          title={`${String(hour).padStart(2, "0")}.00: ${count} antrean`}
                        />
                      </div>
                      <span className="text-[10px] text-gray-500">{hour}</span>
                      <span className="text-[10px] font-medium text-[#14171F] min-h-3">
                        {count > 0 ? count : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <h2 className="font-semibold text-[#14171F] mb-3">Tiket tukar per status</h2>
                <div className="grid grid-cols-2 gap-2">
                  {SWAP_STATUS.map((s) => (
                    <div key={s.key} className="flex items-center justify-between border border-[#E1E4EA] rounded-lg p-3">
                      <span className={`text-xs px-2 py-1 rounded font-medium ${s.cls}`}>{s.label}</span>
                      <span className="text-xl font-bold text-[#14171F]">{data.swapByStatus[s.key] ?? 0}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <h2 className="font-semibold text-[#14171F] mb-3">Produk paling sering ditukar</h2>
                {data.topProducts.length === 0 ? (
                  <p className="text-sm text-gray-500">Belum ada permintaan tukar pada tanggal ini.</p>
                ) : (
                  <ol className="space-y-2">
                    {data.topProducts.map((p, i) => (
                      <li key={p.productId} className="flex items-center justify-between border-b border-[#E1E4EA] pb-2 last:border-b-0">
                        <span className="text-sm text-[#14171F]">
                          {i + 1}. {p.name}
                        </span>
                        <span className="text-sm font-medium text-[#14171F]">{p.count}×</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
              <h2 className="font-semibold text-[#14171F] mb-1">Tiket aktif per runner</h2>
              <p className="text-xs text-gray-500 mb-3">
                Jumlah tiket tukar berstatus Diminta/Diambil (saat ini) dibagi jumlah runner aktif di gerai.
              </p>
              <div className="space-y-2">
                {data.runnerLoads.map((r) => (
                  <div key={r.storeId} className="flex flex-wrap items-center justify-between gap-2 border border-[#E1E4EA] rounded-lg p-3">
                    <div>
                      <p className="font-medium text-[#14171F]">{r.storeName}</p>
                      <p className="text-sm text-gray-600">
                        {r.activeSwaps} tiket aktif ÷ {r.activeRunners} runner aktif ={" "}
                        {r.ratio === null ? "—" : String(r.ratio).replace(".", ",")} tiket per runner · ambang {r.threshold}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded font-medium ${
                        r.exceeds ? "bg-[#FCEBC8] text-[#7A5200]" : "bg-[#DDF1E4] text-[#1B6B3A]"
                      }`}
                    >
                      {r.exceeds ? "Melebihi ambang" : "Aman"}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <p className="text-center text-xs text-gray-500">Data simulasi — bukan data operasional nyata.</p>
          </div>
        )}
      </div>
    </main>
  );
}
