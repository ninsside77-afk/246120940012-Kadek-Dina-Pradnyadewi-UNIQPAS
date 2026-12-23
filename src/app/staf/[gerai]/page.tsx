"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";

type Ticket = {
  id: number;
  number: string;
  status: string;
  source: string;
  itemCount: number;
  roomCode: string | null;
  createdAt: string;
};

type Room = { id: number; code: string; status: string };

type StaffData = {
  store: { code: string; name: string };
  rooms: Room[];
  settings: { maxItemsPerSession: number } | null;
  tickets: Ticket[];
};

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  waiting: { text: "Menunggu", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  called: { text: "Dipanggil", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  in_room: { text: "Di bilik", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  done: { text: "Selesai", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  no_show: { text: "Tidak datang", cls: "bg-[#E1E4EA] text-gray-600" },
  cancelled: { text: "Dibatalkan", cls: "bg-[#E1E4EA] text-gray-600" },
};

const ROOM_STATUS: Record<string, { text: string; cls: string }> = {
  available: { text: "Tersedia", cls: "bg-[#DDF1E4] text-[#1B6B3A] border-[#1B6B3A]" },
  occupied: { text: "Terisi", cls: "bg-[#FCEBC8] text-[#7A5200] border-[#7A5200]" },
  closed: { text: "Ditutup", cls: "bg-[#E1E4EA] text-gray-600 border-gray-400" },
};

function CalledCard({
  ticket,
  maxItems,
  onAction,
}: {
  ticket: Ticket;
  maxItems: number;
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<string | null>;
}) {
  const [count, setCount] = useState(1);
  return (
    <div className="bg-white p-3 rounded-lg border border-[#E1E4EA]">
      <div className="flex items-center justify-between">
        <p className="font-bold text-lg">{ticket.number}</p>
        <span className="text-xs px-2 py-1 rounded bg-[#FCEBC8] text-[#7A5200]">
          Dipanggil · Bilik {ticket.roomCode}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <label className="text-sm text-gray-600" htmlFor={`items-${ticket.id}`}>Jumlah barang</label>
        <input
          id={`items-${ticket.id}`}
          type="number"
          min={1}
          max={maxItems}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="w-20 min-h-10 border border-[#E1E4EA] rounded px-2"
        />
        <span className="text-xs text-gray-500">maks {maxItems}</span>
      </div>
      <button
        onClick={() => onAction("enter", { ticketId: ticket.id, itemCount: count })}
        className="mt-2 w-full min-h-12 bg-[#D90000] text-white rounded-lg font-medium"
      >
        Catat Barang &amp; Masukkan ke Bilik
      </button>
    </div>
  );
}

export default function StafPage() {
  const params = useParams<{ gerai: string }>();
  const gerai = params.gerai;
  const [data, setData] = useState<StaffData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/staff/${gerai}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal memuat data");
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

  const act = async (action: string, payload: Record<string, unknown> = {}) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/staff/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Aksi gagal");
        return json.error || "Aksi gagal";
      }
      await load();
      return null;
    } catch {
      setError("Tidak dapat terhubung ke server");
      return "Tidak dapat terhubung ke server";
    } finally {
      setBusy(false);
    }
  };

  const active = data?.tickets.filter((t) => ["waiting", "called", "in_room"].includes(t.status)) ?? [];
  const doneToday = data?.tickets.filter((t) => t.status === "done").length ?? 0;
  const maxItems = data?.settings?.maxItemsPerSession ?? 3;
  const hasWaiting = active.some((t) => t.status === "waiting");
  const rooms = data?.rooms ?? [];
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId && r.status === "available") ?? null;

  const callNext = async () => {
    if (!selectedRoom) return;
    const roomCode = selectedRoom.code;
    const err = await act("call", { roomId: selectedRoom.id });
    if (!err) {
      setMessage(`Nomor berikutnya dipanggil ke Bilik ${roomCode}.`);
      setSelectedRoomId(null);
    }
  };

  const makeManual = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/staff/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "manual" }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal membuat antrean");
      else {
        setMessage(`Nomor manual dibuat: ${json.number}`);
        load();
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F5F5] p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-1">
          <Link href="/" className="text-sm text-gray-500">← Beranda</Link>
          <LogoutButton />
        </div>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2">Panel Staf</h1>
        <p className="text-sm text-gray-600 mb-6">
          {data?.store.name || gerai} · Data simulasi · Selesai hari ini: {doneToday}
        </p>

        {error && <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-4" role="alert">{error}</div>}
        {message && <div className="bg-[#DDF1E4] text-[#1B6B3A] p-4 rounded-lg mb-4">{message}</div>}

        <section className="mb-6">
          <h2 className="text-sm font-medium text-gray-600 mb-2">Pilih Bilik</h2>
          <p className="text-xs text-gray-500 mb-3">
            Tekan nomor bilik yang tersedia untuk memilih, lalu panggil antrean berikutnya.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {rooms.map((r) => {
              const st = ROOM_STATUS[r.status] ?? { text: r.status, cls: "bg-[#E1E4EA] text-gray-600 border-gray-400" };
              const isSelected = selectedRoomId === r.id && r.status === "available";
              return (
                <div key={r.id} className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={busy || r.status !== "available"}
                    onClick={() => setSelectedRoomId(r.id)}
                    aria-pressed={isSelected}
                    aria-label={`Bilik ${r.code}, ${st.text}`}
                    className={`min-h-16 rounded-lg border px-3 py-2 text-left ${st.cls} ${
                      isSelected ? "ring-2 ring-[#D90000] ring-offset-2" : ""
                    } ${r.status !== "available" ? "cursor-not-allowed" : ""}`}
                  >
                    <span className="block font-semibold">Bilik {r.code}</span>
                    <span className="block text-xs">{st.text}</span>
                  </button>
                  {r.status === "available" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("room", { roomId: r.id, status: "closed" })}
                      className="text-xs text-gray-500 underline disabled:opacity-50"
                    >
                      Tutup bilik
                    </button>
                  )}
                  {r.status === "closed" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("room", { roomId: r.id, status: "available" })}
                      className="text-xs text-gray-500 underline disabled:opacity-50"
                    >
                      Buka bilik
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            onClick={callNext}
            disabled={busy || !selectedRoom || !hasWaiting}
            className="min-h-12 bg-[#D90000] text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            title={!selectedRoom ? "Pilih bilik yang tersedia terlebih dahulu" : undefined}
          >
            {selectedRoom ? `Panggil ke Bilik ${selectedRoom.code}` : "Panggil Berikutnya"}
          </button>
          <button
            onClick={makeManual}
            disabled={busy}
            className="min-h-12 bg-white border border-[#E1E4EA] rounded-lg font-medium disabled:opacity-60"
          >
            Antrean Manual
          </button>
        </div>
        {!selectedRoom && (
          <p className="text-xs text-gray-500 -mt-4 mb-4">
            Pilih bilik yang tersedia terlebih dahulu untuk memanggil antrean berikutnya.
          </p>
        )}

        <section className="mb-6">
          <h2 className="text-sm font-medium text-gray-600 mb-2">Antrean Aktif ({active.length})</h2>
          <div className="space-y-2">
            {active.length === 0 && (
              <p className="bg-white p-4 rounded-lg border border-[#E1E4EA] text-gray-500 text-sm">
                Tidak ada antrean aktif.
              </p>
            )}
            {active.map((t) => {
              const st = STATUS_LABEL[t.status] ?? { text: t.status, cls: "bg-[#E1E4EA] text-gray-600" };
              if (t.status === "called") {
                return <CalledCard key={t.id} ticket={t} maxItems={maxItems} onAction={act} />;
              }
              return (
                <div key={t.id} className="bg-white p-3 rounded-lg border border-[#E1E4EA]">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-lg">{t.number}</p>
                      <p className="text-xs text-gray-500">
                        {t.source === "staff" ? "Antrean manual staf" : "Ambil sendiri"}
                        {t.itemCount > 0 ? ` · ${t.itemCount} barang` : ""}
                        {t.roomCode ? ` · Bilik ${t.roomCode}` : ""}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded font-medium ${st.cls}`}>{st.text}</span>
                  </div>
                  {t.status === "in_room" && (
                    <button
                      onClick={() => act("finish", { ticketId: t.id })}
                      disabled={busy}
                      className="mt-2 w-full min-h-12 bg-[#1B6B3A] text-white rounded-lg font-medium disabled:opacity-60"
                    >
                      Selesaikan Sesi (Bilik Kembali Tersedia)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <Link
          href={`/g/${gerai}/layar`}
          target="_blank"
          className="flex items-center justify-center min-h-12 w-full border border-[#E1E4EA] bg-white rounded-lg font-medium"
        >
          Buka Layar Antrean (tab baru)
        </Link>
      </div>
    </main>
  );
}
