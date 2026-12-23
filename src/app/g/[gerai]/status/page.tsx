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
  unavailable: { text: "Tidak tersedia", cls: "bg-[#E1E4EA] text-gray-700" },
  cancelled: { text: "Dibatalkan", cls: "bg-[#E1E4EA] text-gray-600" },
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
    <main className="min-h-screen bg-[#F5F5F5] p-4">
      <div className="max-w-md mx-auto">
        <Link href={`/g/${gerai}/antrean`} className="text-sm text-gray-500">← Ambil antrean</Link>
        <h1 className="text-2xl font-bold text-[#14171F] mt-2 mb-6">Status Antrean</h1>

        {error && <div className="bg-red-100 text-red-800 p-4 rounded-lg mb-4">{error}</div>}

        {loading && (
          <div className="bg-white p-6 rounded-[14px] border border-[#E1E4EA]">Memuat...</div>
        )}

        {!loading && !ticket && (
          <div className="bg-white p-6 rounded-[14px] border border-[#E1E4EA]">
            <p className="font-medium mb-2">Belum ada antrean aktif</p>
            <p className="text-sm text-gray-600 mb-4">Ambil nomor antrean terlebih dahulu.</p>
            <Link
              href={`/g/${gerai}/antrean`}
              className="flex items-center justify-center min-h-12 w-full bg-[#D90000] text-white rounded-lg font-medium"
            >
              Ambil Nomor Antrean
            </Link>
          </div>
        )}

        {!loading && ticket && (
          <div className="space-y-4">
            <div
              className={`p-6 rounded-[14px] border ${
                isCalled ? "bg-[#DDF1E4] border-[#1B6B3A]" : "bg-white border-[#E1E4EA]"
              }`}
            >
              <p className="text-sm text-gray-600 mb-1">Nomor antrean kamu</p>
              <p className="bg-white rounded-[14px] border border-[#E1E4EA] p-2 inline-block text-8xl font-extrabold tracking-tight text-[#D90000]">{ticket.number}</p>

              {isCalled ? (
                <div className="mt-4" role="status" aria-live="assertive">
                  <p className="text-2xl font-bold text-[#1B6B3A]">
                    Giliranmu, menuju bilik {ticket.roomCode || "-"}
                  </p>
                  <p className="text-sm text-[#1B6B3A] mt-1">Segera masuk ke bilik yang ditentukan.</p>
                </div>
              ) : (
                <p className="mt-3 text-gray-600">Menunggu giliran. Halaman ini diperbarui otomatis tiap 5 detik.</p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="bg-white/70 rounded-lg p-3 border border-[#E1E4EA]">
                  <p className="text-gray-500">Posisi</p>
                  <p className="text-xl font-semibold">{ticket.status === "waiting" ? ticket.position : "-"}</p>
                </div>
                <div className="bg-white/70 rounded-lg p-3 border border-[#E1E4EA]">
                  <p className="text-gray-500">Estimasi</p>
                  <p className="text-xl font-semibold">{ticket.estimateMinutes} menit</p>
                </div>
              </div>
            </div>

            {ticket.status === "waiting" && (
              <button
                onClick={cancelQueue}
                disabled={busy}
                className="w-full min-h-12 border border-[#E1E4EA] bg-white rounded-lg font-medium"
              >
                {busy ? "Memproses..." : "Batalkan Antrean"}
              </button>
            )}

            {/* Tiket tukar: hanya bisa diminta saat tiket in_room (FR-08) */}
            {ticket.status === "in_room" && (
              <section className="bg-white p-4 rounded-[14px] border border-[#E1E4EA]">
                <h2 className="font-semibold text-[#14171F] mb-1">Tiket Tukar Barang</h2>
                <p className="text-xs text-gray-500 mb-3">
                  Barang lama keluar, barang baru masuk. Jumlah barang tidak berubah.
                </p>

                {swapError && (
                  <div className="bg-red-100 text-red-800 p-3 rounded-lg text-sm mb-3" role="alert">
                    {swapError}
                  </div>
                )}

                {swaps.length > 0 && (
                  <div className="space-y-2 mb-3">
                    {swaps.map((s) => {
                      const label = SWAP_LABEL[s.status] ?? {
                        text: s.status,
                        cls: "bg-[#E1E4EA] text-gray-600",
                      };
                      return (
                        <div key={s.id} className="border border-[#E1E4EA] rounded-lg p-3">
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-sm font-medium text-[#14171F]">{s.productName}</p>
                            <span className={`text-xs px-2 py-1 rounded font-medium ${label.cls}`}>
                              {label.text}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">Rak {s.productRack}</p>
                          <p className="text-sm text-gray-700 mt-1">
                            Tukar: {s.fromSize} → {s.toSize} · warna {s.toColor}
                            {s.toProductName ? ` · ganti produk: ${s.toProductName}` : ""}
                          </p>
                          {s.status === "unavailable" && (
                            <p className="text-xs text-gray-600 mt-1">
                              Maaf, ukuran atau warna yang diminta tidak tersedia. Silakan hubungi staf.
                            </p>
                          )}
                          {s.status === "requested" && (
                            <button
                              onClick={() => cancelSwap(s.id)}
                              disabled={busySwapId === s.id}
                              className="mt-2 w-full min-h-12 border border-[#E1E4EA] rounded-lg font-medium disabled:opacity-60"
                            >
                              {busySwapId === s.id ? "Memproses..." : "Batalkan Permintaan"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-xs text-gray-500 mb-2">
                  Permintaan aktif: {activeSwaps.length} dari {itemCount} barang di bilik
                </p>

                {limitReached && (
                  <p className="text-sm text-gray-600 mb-2">
                    Permintaan aktif sudah mencapai jumlah barang di bilik.
                  </p>
                )}

                {!showForm && !limitReached && (
                  <button
                    onClick={() => {
                      setSwapError(null);
                      setShowForm(true);
                    }}
                    className="w-full min-h-12 bg-[#D90000] text-white rounded-lg font-medium"
                  >
                    Minta Tukar
                  </button>
                )}

                {!showForm && limitReached && (
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-12 bg-[#D90000] text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Kirim Permintaan
                  </button>
                )}

                {showForm && (
                  <form onSubmit={submitSwap} className="space-y-3">
                    <div>
                      <label htmlFor="productId" className="block text-sm text-gray-600 mb-1">
                        Produk asal
                      </label>
                      <select
                        id="productId"
                        required
                        value={form.productId}
                        onChange={(e) => setForm({ ...form, productId: e.target.value })}
                        className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 bg-white"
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
                        <label htmlFor="fromSize" className="block text-sm text-gray-600 mb-1">
                          Ukuran asal
                        </label>
                        <select
                          id="fromSize"
                          value={form.fromSize}
                          onChange={(e) => setForm({ ...form, fromSize: e.target.value })}
                          className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 bg-white"
                        >
                          {SIZES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="toSize" className="block text-sm text-gray-600 mb-1">
                          Ukuran tujuan
                        </label>
                        <select
                          id="toSize"
                          value={form.toSize}
                          onChange={(e) => setForm({ ...form, toSize: e.target.value })}
                          className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 bg-white"
                        >
                          {SIZES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="toColor" className="block text-sm text-gray-600 mb-1">
                          Warna tujuan
                        </label>
                        <select
                          id="toColor"
                          value={form.toColor}
                          onChange={(e) => setForm({ ...form, toColor: e.target.value })}
                          className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 bg-white"
                        >
                          {COLORS.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="toProductId" className="block text-sm text-gray-600 mb-1">
                          Produk pengganti (opsional)
                        </label>
                        <select
                          id="toProductId"
                          value={form.toProductId}
                          onChange={(e) => setForm({ ...form, toProductId: e.target.value })}
                          className="w-full min-h-12 border border-[#E1E4EA] rounded-lg px-3 bg-white"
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
                      <p className="text-sm text-gray-600">
                        Permintaan aktif sudah mencapai jumlah barang di bilik.
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setShowForm(false)}
                        className="min-h-12 border border-[#E1E4EA] rounded-lg font-medium"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={busy || limitReached}
                        className="min-h-12 bg-[#D90000] text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {busy ? "Mengirim..." : "Kirim Permintaan"}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {(ticket.status === "waiting" || ticket.status === "called") && (
              <p className="text-center text-xs text-gray-500">
                Tombol Minta Tukar aktif saat kamu sudah berada di bilik.
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
