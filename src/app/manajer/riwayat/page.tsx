"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import ManajerNav from "@/components/ManajerNav";

type HistoryTicket = {
  id: number;
  number: string;
  storeCode: string;
  storeName: string;
  status: string;
  source: string;
  itemCount: number;
  roomCode: string | null;
  createdAt: string | null;
  calledAt: string | null;
  enteredAt: string | null;
  finishedAt: string | null;
};

type HistorySwap = {
  id: number;
  ticketNumber: string;
  storeCode: string;
  storeName: string;
  roomCode: string | null;
  productName: string;
  productRack: string;
  toProductName: string | null;
  fromSize: string | null;
  toSize: string | null;
  toColor: string | null;
  status: string;
  runnerName: string | null;
  requestedAt: string | null;
  pickedAt: string | null;
  deliveredAt: string | null;
};

type HistoryData = {
  date: string;
  store: string;
  today: string;
  stores: Array<{ code: string; name: string }>;
  tickets: HistoryTicket[];
  swaps: HistorySwap[];
};

const TICKET_STATUS: Record<string, { text: string; cls: string }> = {
  waiting: { text: "Menunggu", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  called: { text: "Dipanggil", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  in_room: { text: "Di bilik", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  done: { text: "Selesai", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  no_show: { text: "Tidak datang", cls: "bg-[#E1E4EA] text-gray-600" },
  cancelled: { text: "Dibatalkan", cls: "bg-[#E1E4EA] text-gray-600" },
};

const SWAP_STATUS: Record<string, { text: string; cls: string }> = {
  requested: { text: "Diminta", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  picked: { text: "Diambil", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  delivered: { text: "Diantar", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  unavailable: { text: "Tidak tersedia", cls: "bg-[#E1E4EA] text-gray-700" },
  cancelled: { text: "Dibatalkan", cls: "bg-[#E1E4EA] text-gray-600" },
};

function time(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export default function RiwayatPage() {
  const [today] = useState(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date())
  );
  const [date, setDate] = useState(today);
  const [store, setStore] = useState("all");
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/manajer/history?date=${encodeURIComponent(date)}&store=${encodeURIComponent(store)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal memuat riwayat");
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

  return (
    <main className="min-h-screen bg-[#F5F5F5] p-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between">
          <Link href="/manajer" className="text-sm text-gray-500">← Dashboard Manajer</Link>
          <LogoutButton />
        </div>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2 mb-1">Riwayat Harian</h1>
        <p className="text-sm text-gray-600 mb-4">Data simulasi · Daftar antrean dan tiket tukar per tanggal dan gerai</p>

        <ManajerNav />

        <div className="bg-white p-4 rounded-[14px] border border-[#E1E4EA] mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="hist-date" className="block text-xs text-gray-500 mb-1">Tanggal</label>
            <input
              id="hist-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || today)}
              className="min-h-12 border border-[#E1E4EA] rounded-lg px-3"
            />
          </div>
          <div>
            <label htmlFor="hist-store" className="block text-xs text-gray-500 mb-1">Gerai</label>
            <select
              id="hist-store"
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
          <div className="space-y-6">
            <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
              <h2 className="font-semibold text-[#14171F] mb-3">Daftar Antrean ({data.tickets.length})</h2>
              {data.tickets.length === 0 ? (
                <p className="text-sm text-gray-500">Tidak ada antrean pada tanggal dan gerai ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] text-sm text-left">
                    <thead className="text-xs text-gray-500 border-b border-[#E1E4EA]">
                      <tr>
                        <th className="py-2 pr-3">Nomor</th>
                        <th className="py-2 pr-3">Gerai</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Barang</th>
                        <th className="py-2 pr-3">Bilik</th>
                        <th className="py-2 pr-3">Sumber</th>
                        <th className="py-2 pr-3">Dibuat</th>
                        <th className="py-2 pr-3">Dipanggil</th>
                        <th className="py-2 pr-3">Masuk</th>
                        <th className="py-2">Selesai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.tickets.map((t) => {
                        const st = TICKET_STATUS[t.status] ?? { text: t.status, cls: "bg-[#E1E4EA] text-gray-600" };
                        return (
                          <tr key={t.id} className="border-b border-[#E1E4EA] last:border-b-0">
                            <td className="py-2 pr-3 font-medium">{t.number}</td>
                            <td className="py-2 pr-3">{t.storeName}</td>
                            <td className="py-2 pr-3">
                              <span className={`text-xs px-2 py-1 rounded font-medium ${st.cls}`}>{st.text}</span>
                            </td>
                            <td className="py-2 pr-3">{t.itemCount}</td>
                            <td className="py-2 pr-3">{t.roomCode ? `Bilik ${t.roomCode}` : "-"}</td>
                            <td className="py-2 pr-3">{t.source === "staff" ? "Staf" : "Mandiri"}</td>
                            <td className="py-2 pr-3">{time(t.createdAt)}</td>
                            <td className="py-2 pr-3">{time(t.calledAt)}</td>
                            <td className="py-2 pr-3">{time(t.enteredAt)}</td>
                            <td className="py-2">{time(t.finishedAt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
              <h2 className="font-semibold text-[#14171F] mb-3">Daftar Tiket Tukar ({data.swaps.length})</h2>
              {data.swaps.length === 0 ? (
                <p className="text-sm text-gray-500">Tidak ada tiket tukar pada tanggal dan gerai ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] text-sm text-left">
                    <thead className="text-xs text-gray-500 border-b border-[#E1E4EA]">
                      <tr>
                        <th className="py-2 pr-3">No. Antrean</th>
                        <th className="py-2 pr-3">Gerai</th>
                        <th className="py-2 pr-3">Bilik</th>
                        <th className="py-2 pr-3">Produk Asal</th>
                        <th className="py-2 pr-3">Tujuan Tukar</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Runner</th>
                        <th className="py-2 pr-3">Diminta</th>
                        <th className="py-2 pr-3">Diambil</th>
                        <th className="py-2">Diantar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.swaps.map((s) => {
                        const st = SWAP_STATUS[s.status] ?? { text: s.status, cls: "bg-[#E1E4EA] text-gray-600" };
                        return (
                          <tr key={s.id} className="border-b border-[#E1E4EA] last:border-b-0">
                            <td className="py-2 pr-3 font-medium">{s.ticketNumber}</td>
                            <td className="py-2 pr-3">{s.storeName}</td>
                            <td className="py-2 pr-3">{s.roomCode ? `Bilik ${s.roomCode}` : "-"}</td>
                            <td className="py-2 pr-3">
                              {s.productName} <span className="text-gray-500">(rak {s.productRack})</span>
                            </td>
                            <td className="py-2 pr-3">
                              {s.fromSize} → {s.toSize}, {s.toColor}
                              {s.toProductName ? ` · ganti: ${s.toProductName}` : ""}
                            </td>
                            <td className="py-2 pr-3">
                              <span className={`text-xs px-2 py-1 rounded font-medium ${st.cls}`}>{st.text}</span>
                            </td>
                            <td className="py-2 pr-3">{s.runnerName ?? "-"}</td>
                            <td className="py-2 pr-3">{time(s.requestedAt)}</td>
                            <td className="py-2 pr-3">{time(s.pickedAt)}</td>
                            <td className="py-2">{time(s.deliveredAt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <p className="text-center text-xs text-gray-500">Data simulasi — bukan data operasional nyata.</p>
          </div>
        )}
      </div>
    </main>
  );
}
