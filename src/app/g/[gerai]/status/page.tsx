"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Ticket = {
  id: number;
  number: string;
  status: string;
  itemCount: number;
  roomCode: string | null;
  position: number;
  estimateMinutes: number;
  calledMessage: string | null;
};

type Product = { id: number; name: string; category: string | null; rackLocation: string | null };

type Swap = {
  id: number;
  status: string;
  productName: string;
  productRack: string;
  toProductName: string | null;
  fromSize: string | null;
  toSize: string | null;
  toColor: string | null;
  requestedAt: string | null;
  pickedAt: string | null;
  deliveredAt: string | null;
};

const SIZES = ["S", "M", "L", "XL"];
const COLORS = ["Hitam", "Putih", "Navy", "Abu", "Biru", "Krem"];

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // abaikan bila browser tidak mendukung
  }
}

const SWAP_LABEL: Record<string, { text: string; cls: string }> = {
  requested: { text: "Diminta", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  picked: { text: "Diambil", cls: "bg-[#FCEBC8] text-[#7A5200]" },
  delivered: { text: "Diantar", cls: "bg-[#DDF1E4] text-[#1B6B3A]" },
  unavailable: { text: "Tidak tersedia", cls: "bg-[#E0E0E0] text-[#666666]" },
  cancelled: { text: "Dibatalkan", cls: "bg-[#E0E0E0] text-[#666666]" },
};

export default function StatusPage() {
  const params = useParams<{ gerai: string }>();
  const gerai = params.gerai;
  const [token, setToken] = useState<string | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [swaps, setSwaps] = useState<Swap[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busySwapId, setBusySwapId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    productId: "",
    fromSize: "M",
    toSize: "L",
    toColor: "Hitam",
    toProductId: "",
  });
  const prevCalledRef = useRef<number | null>(null);

  useEffect(() => {
    setToken(localStorage.getItem(`queue_token_${gerai}`));
  }, [gerai]);

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/queue/${gerai}?token=${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Gagal memuat");
      else {
        setError(null);
        setTicket(data.ticket);
        setSwaps(data.swaps ?? []);
        setProducts(data.products ?? []);
        setForm((f) =>
          f.productId || !data.products?.length
            ? f
            : { ...f, productId: String(data.products[0].id) }
        );
        const calledNow = data.ticket?.calledMessage ? data.ticket.id : null;
        if (calledNow && prevCalledRef.current !== calledNow) {
          if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
          beep();
        }
        prevCalledRef.current = calledNow;
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setLoading(false);
    }
  }, [gerai, token]);

  useEffect(() => {
    if (!token) return;
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [token, load]);

  // Suara hanya aktif setelah pengguna berinteraksi dengan halaman
  useEffect(() => {
    const unlock = () => {
      try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (Ctx) new Ctx().close();
      } catch {}
      window.removeEventListener("click", unlock);
      window.removeEventListener("touchstart", unlock);
    };
    window.addEventListener("click", unlock);
    window.addEventListener("touchstart", unlock);
    return () => {
      window.removeEventListener("click", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, []);

  const cancelQueue = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/queue/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action: "cancel" }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Gagal membatalkan");
      else setTicket(null);
    } finally {
      setBusy(false);
    }
  };

  const submitSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setSwapError(null);
    try {
      const res = await fetch(`/api/swap/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          action: "create",
          productId: Number(form.productId),
          fromSize: form.fromSize,
          toSize: form.toSize,
          toColor: form.toColor,
          toProductId: form.toProductId ? Number(form.toProductId) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) setSwapError(data.error || "Gagal mengirim permintaan tukar");
      else {
        setShowForm(false);
        await load();
      }
    } catch {
      setSwapError("Tidak dapat terhubung ke server");
    } finally {
      setBusy(false);
    }
  };

  const cancelSwap = async (swapId: number) => {
    if (!token) return;
    setBusySwapId(swapId);
    setSwapError(null);
    try {
      const res = await fetch(`/api/swap/${gerai}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action: "cancel", swapId }),
      });
      const data = await res.json();
      if (!res.ok) setSwapError(data.error || "Gagal membatalkan permintaan");
      else await load();
    } catch {
      setSwapError("Tidak dapat terhubung ke server");
    } finally {
      setBusySwapId(null);
    }
  };

  const isCalled = ticket?.status === "called" || ticket?.status === "in_room";
  const activeSwaps = swaps.filter((s) => s.status === "requested" || s.status === "picked");
  const itemCount = ticket?.itemCount ?? 0;
  const limitReached = activeSwaps.length >= itemCount;

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-md mx-auto">
        <Link href="/" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Beranda</Link>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3 mb-7">Status Antrean</h1>

        {error && <div className="bg-white border border-[#D90000] text-[#D90000] text-sm font-medium p-4 mb-4">{error}</div>}

        {loading && (
          <div className="bg-white p-6 border border-[#E0E0E0]">Memuat...</div>
        )}

        {!loading && !ticket && (
          <div className="bg-white p-6 border border-[#E0E0E0]">
            <p className="text-[17px] font-bold text-[#1B1B1B] mb-2">Belum ada antrean aktif</p>
            <p className="text-[15px] text-[#666666] mb-5">Ambil nomor antrean terlebih dahulu.</p>
            <Link
              href={`/g/${gerai}/antrean`}
              className="flex items-center justify-center h-12 w-full bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.12em]"
            >
              Ambil Nomor Antrean
            </Link>
          </div>
        )}

        {!loading && ticket && (
          <div className="space-y-5">
            <div
              className={`p-6 border ${
                isCalled ? "bg-[#DDF1E4] border-[#1B6B3A]" : "bg-white border-[#E0E0E0]"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] mb-2">Nomor antrean kamu</p>
              <p className="w-full whitespace-nowrap text-center font-extrabold leading-none text-[#D90000]" style={{ fontSize: "clamp(3rem, 18vw, 6rem)" }}>{ticket.number}</p>

              {isCalled ? (
                <div className="mt-5" role="status" aria-live="assertive">
                  <p className="text-2xl leading-snug font-extrabold text-[#1B6B3A]">
                    Giliranmu, menuju bilik {ticket.roomCode || "-"}
                  </p>
                  <p className="text-sm text-[#1B6B3A] mt-2">Segera masuk ke bilik yang ditentukan.</p>
                </div>
              ) : (
                <p className="mt-4 text-[15px] leading-relaxed text-[#666666]">Menunggu giliran. Halaman ini diperbarui otomatis tiap 5 detik.</p>
              )}

              {ticket.status === "waiting" && (
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="bg-white p-4 border border-[#E0E0E0]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666]">Posisi</p>
                    <p className="text-xl font-extrabold text-[#1B1B1B]">{ticket.position}</p>
                  </div>
                  <div className="bg-white p-4 border border-[#E0E0E0]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666]">Estimasi</p>
                    <p className="text-xl font-extrabold text-[#1B1B1B]">{ticket.estimateMinutes} menit</p>
                  </div>
                </div>
              )}
            </div>

            {ticket.status === "waiting" && (
              <button
                onClick={cancelQueue}
                disabled={busy}
                className="w-full h-12 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.12em]"
              >
                {busy ? "Memproses..." : "Batalkan Antrean"}
              </button>
            )}

            {/* Tiket tukar: hanya bisa diminta saat tiket in_room (FR-08) */}
            {ticket.status === "in_room" && (
              <section className="bg-white p-5 border border-[#E0E0E0]">
                <h2 className="text-[17px] font-bold text-[#1B1B1B] mb-2">Tiket Tukar Barang</h2>
                <p className="text-[13px] leading-relaxed text-[#666666] mb-4">
                  Barang lama keluar, barang baru masuk. Jumlah barang tidak berubah.
                </p>

                {swapError && (
                  <div className="bg-white border border-[#D90000] text-[#D90000] p-3 text-sm font-medium mb-3" role="alert">
                    {swapError}
                  </div>
                )}

                {swaps.length > 0 && (
                  <div className="space-y-3 mb-4">
                    {swaps.map((s) => {
                      const label = SWAP_LABEL[s.status] ?? {
                        text: s.status,
                        cls: "bg-[#E0E0E0] text-[#666666]",
                      };
                      return (
                        <div key={s.id} className="border border-[#E0E0E0] p-4">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <p className="text-[15px] font-semibold text-[#1B1B1B]">{s.productName}</p>
                            <span className={`shrink-0 text-[10px] px-2 py-1 font-semibold uppercase tracking-[0.1em] ${label.cls}`}>
                              {label.text}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#666666]">Rak {s.productRack}</p>
                          <p className="text-[13px] text-[#1B1B1B] mt-1">
                            Tukar: {s.fromSize} → {s.toSize} · warna {s.toColor}
                            {s.toProductName ? ` · ganti produk: ${s.toProductName}` : ""}
                          </p>
                          {s.status === "unavailable" && (
                            <p className="text-[13px] text-[#666666] mt-2">
                              Maaf, ukuran atau warna yang diminta tidak tersedia. Silakan hubungi staf.
                            </p>
                          )}
                          {s.status === "requested" && (
                            <button
                              onClick={() => cancelSwap(s.id)}
                              disabled={busySwapId === s.id}
                              className="mt-3 w-full h-12 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.12em] disabled:opacity-60"
                            >
                              {busySwapId === s.id ? "Memproses..." : "Batalkan Permintaan"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-3">
                  Permintaan aktif: {activeSwaps.length} dari {itemCount} barang di bilik
                </p>

                {limitReached && (
                  <p className="text-[13px] text-[#666666] mb-3">
                    Permintaan aktif sudah mencapai jumlah barang di bilik.
                  </p>
                )}

                {!showForm && !limitReached && (
                  <button
                    onClick={() => {
                      setSwapError(null);
                      setShowForm(true);
                    }}
                    className="w-full h-12 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.12em]"
                  >
                    Minta Tukar
                  </button>
                )}

                {!showForm && limitReached && (
                  <button
                    type="button"
                    disabled
                    className="w-full h-12 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.12em] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Kirim Permintaan
                  </button>
                )}

                {showForm && (
                  <form onSubmit={submitSwap} className="space-y-4">
                    <div>
                      <label htmlFor="productId" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">
                        Produk asal
                      </label>
                      <select
                        id="productId"
                        required
                        value={form.productId}
                        onChange={(e) => setForm({ ...form, productId: e.target.value })}
                        className="w-full h-12 border border-[#E0E0E0] bg-white px-3 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
                      >
                        <option value="">Pilih produk</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (rak {p.rackLocation})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="fromSize" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">
                          Ukuran asal
                        </label>
                        <select
                          id="fromSize"
                          value={form.fromSize}
                          onChange={(e) => setForm({ ...form, fromSize: e.target.value })}
                          className="w-full h-12 border border-[#E0E0E0] bg-white px-3 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
                        >
                          {SIZES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="toSize" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">
                          Ukuran tujuan
                        </label>
                        <select
                          id="toSize"
                          value={form.toSize}
                          onChange={(e) => setForm({ ...form, toSize: e.target.value })}
                          className="w-full h-12 border border-[#E0E0E0] bg-white px-3 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
                        >
                          {SIZES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="toColor" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">
                          Warna tujuan
                        </label>
                        <select
                          id="toColor"
                          value={form.toColor}
                          onChange={(e) => setForm({ ...form, toColor: e.target.value })}
                          className="w-full h-12 border border-[#E0E0E0] bg-white px-3 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
                        >
                          {COLORS.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="toProductId" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">
                          Produk pengganti (opsional)
                        </label>
                        <select
                          id="toProductId"
                          value={form.toProductId}
                          onChange={(e) => setForm({ ...form, toProductId: e.target.value })}
                          className="w-full h-12 border border-[#E0E0E0] bg-white px-3 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] focus:ring-2 focus:ring-[#E0E0E0]"
                        >
                          <option value="">Sama (ganti ukuran/warna)</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {limitReached && (
                      <p className="text-[13px] text-[#666666]">
                        Permintaan aktif sudah mencapai jumlah barang di bilik.
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setShowForm(false)}
                        className="h-12 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.12em]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={busy || limitReached}
                        className="h-12 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.12em] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {busy ? "Mengirim..." : "Kirim Permintaan"}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {(ticket.status === "waiting" || ticket.status === "called") && (
              <p className="text-center text-[13px] text-[#666666]">
                Tombol Minta Tukar aktif saat kamu sudah berada di bilik.
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
