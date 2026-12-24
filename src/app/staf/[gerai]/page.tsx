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
  no_show: { text: "Tidak datang", cls: "bg-[#E0E0E0] text-[#666666]" },
  cancelled: { text: "Dibatalkan", cls: "bg-[#E0E0E0] text-[#666666]" },
};

const ROOM_STATUS: Record<string, { text: string; cls: string }> = {
  available: { text: "Tersedia", cls: "bg-[#DDF1E4] text-[#1B6B3A] border-[#1B6B3A]" },
  occupied: { text: "Terisi", cls: "bg-[#FCEBC8] text-[#7A5200] border-[#7A5200]" },
  closed: { text: "Ditutup", cls: "bg-[#E0E0E0] text-[#666666] border-[#666666]" },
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
    <div className="bg-white p-4 border border-[#E0E0E0]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xl font-extrabold text-[#1B1B1B]">{ticket.number}</p>
        <span className="shrink-0 text-[10px] px-2 py-1 font-semibold uppercase tracking-[0.1em] bg-[#FCEBC8] text-[#7A5200]">
          Dipanggil · Bilik {ticket.roomCode}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666]" htmlFor={`items-${ticket.id}`}>Jumlah barang</label>
        <input
          id={`items-${ticket.id}`}
          type="number"
          min={1}
          max={maxItems}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="w-24 h-12 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
        />
        <span className="text-[13px] text-[#666666]">maks {maxItems}</span>
      </div>
      <button
        onClick={() => onAction("enter", { ticketId: ticket.id, itemCount: count })}
        className="mt-3 w-full min-h-12 py-2 bg-[#D90000] text-white text-[13px] font-semibold leading-tight disabled:opacity-60"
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
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-1">
          <Link href="/" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Beranda</Link>
          <LogoutButton />
        </div>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3">Panel Staf</h1>
        <p className="text-[13px] text-[#666666] mb-7">
          {data?.store.name || gerai} · Data simulasi · Selesai hari ini: {doneToday}
        </p>

        {error && <div className="bg-white border border-[#D90000] text-[#D90000] text-sm font-medium p-4 mb-4" role="alert">{error}</div>}
        {message && <div className="bg-white border border-[#1B6B3A] text-[#1B6B3A] text-sm font-medium p-4 mb-4">{message}</div>}

        <section className="mb-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-2">Pilih Bilik</h2>
          <p className="text-[13px] text-[#666666] mb-4">
            Tekan nomor bilik yang tersedia untuk memilih, lalu panggil antrean berikutnya.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {rooms.map((r) => {
              const st = ROOM_STATUS[r.status] ?? { text: r.status, cls: "bg-[#E0E0E0] text-[#666666] border-[#666666]" };
              const isSelected = selectedRoomId === r.id && r.status === "available";
              return (
                <div key={r.id} className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={busy || r.status !== "available"}
                    onClick={() => setSelectedRoomId(r.id)}
                    aria-pressed={isSelected}
                    aria-label={`Bilik ${r.code}, ${st.text}`}
                    className={`min-h-16 border px-3 py-2 text-left ${st.cls} ${
                      isSelected ? "ring-2 ring-[#1B1B1B] ring-offset-2" : ""
                    } ${r.status !== "available" ? "cursor-not-allowed" : ""}`}
                  >
                    <span className="block font-bold">Bilik {r.code}</span>
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.08em]">{st.text}</span>
                  </button>
                  {r.status === "available" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("room", { roomId: r.id, status: "closed" })}
                      className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#666666] underline underline-offset-2 disabled:opacity-50"
                    >
                      Tutup bilik
                    </button>
                  )}
                  {r.status === "closed" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("room", { roomId: r.id, status: "available" })}
                      className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#666666] underline underline-offset-2 disabled:opacity-50"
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
            className="min-h-12 py-2 bg-[#D90000] text-white text-[13px] font-semibold leading-tight disabled:opacity-50 disabled:cursor-not-allowed"
            title={!selectedRoom ? "Pilih bilik yang tersedia terlebih dahulu" : undefined}
          >
            {selectedRoom ? `Panggil ke Bilik ${selectedRoom.code}` : "Panggil Berikutnya"}
          </button>
          <button
            onClick={makeManual}
            disabled={busy}
            className="min-h-12 py-2 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold leading-tight disabled:opacity-60"
          >
            Antrean Manual
          </button>
        </div>
        {!selectedRoom && (
          <p className="text-[13px] text-[#666666] -mt-4 mb-6">
            Pilih bilik yang tersedia terlebih dahulu untuk memanggil antrean berikutnya.
          </p>
        )}

        <section className="mb-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-2">Antrean Aktif ({active.length})</h2>
          <div className="space-y-3">
            {active.length === 0 && (
              <p className="bg-white p-5 border border-[#E0E0E0] text-[#666666] text-[15px]">
                Tidak ada antrean aktif.
              </p>
            )}
            {active.map((t) => {
              const st = STATUS_LABEL[t.status] ?? { text: t.status, cls: "bg-[#E0E0E0] text-[#666666]" };
              if (t.status === "called") {
                return <CalledCard key={t.id} ticket={t} maxItems={maxItems} onAction={act} />;
              }
              return (
                <div key={t.id} className="bg-white p-4 border border-[#E0E0E0]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xl font-extrabold text-[#1B1B1B]">{t.number}</p>
                      <p className="text-[13px] text-[#666666]">
                        {t.source === "staff" ? "Antrean manual staf" : "Ambil sendiri"}
                        {t.itemCount > 0 ? ` · ${t.itemCount} barang` : ""}
                        {t.roomCode ? ` · Bilik ${t.roomCode}` : ""}
                      </p>
                    </div>
                    <span className={`shrink-0 text-[10px] px-2 py-1 font-semibold uppercase tracking-[0.1em] ${st.cls}`}>{st.text}</span>
                  </div>
                  {t.status === "in_room" && (
                    <button
                      onClick={() => act("finish", { ticketId: t.id })}
                      disabled={busy}
                      className="mt-3 w-full min-h-12 py-2 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold leading-tight disabled:opacity-60"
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
          className="flex items-center justify-center min-h-12 w-full border border-[#1B1B1B] bg-white text-[#1B1B1B] text-[13px] font-semibold leading-tight"
        >
          Buka Layar Antrean (tab baru)
        </Link>
      </div>
    </main>
  );
}
