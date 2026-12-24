"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import ManajerNav from "@/components/ManajerNav";

type Store = { id: number; code: string; name: string; city: string | null; roomCount?: number };
type Room = { id: number; code: string; status: string };
type RoomStore = { id: number; code: string; name: string; city: string | null; rooms: Room[] };
type Product = { id: number; name: string; category: string | null; rackLocation: string | null };
type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  storeId: number | null;
  isActive: number | null;
};

const ROOM_STATUS_TEXT: Record<string, string> = {
  available: "Tersedia",
  occupied: "Terisi",
  closed: "Ditutup",
};

type Tab = "gerai" | "bilik" | "produk" | "akun";

export default function KelolaPage() {
  const [tab, setTab] = useState<Tab>("gerai");
  const [stores, setStores] = useState<Store[]>([]);
  const [roomStores, setRoomStores] = useState<RoomStore[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Form tambah
  const [newStore, setNewStore] = useState({ code: "", name: "", city: "" });
  const [newCodes, setNewCodes] = useState<Record<number, string>>({});
  const [newProduct, setNewProduct] = useState({ name: "", category: "", rackLocation: "" });
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "staff",
    storeId: "",
  });

  // Form edit inline
  const [storeEdit, setStoreEdit] = useState<Record<number, { code: string; name: string; city: string }>>({});
  const [editRoomCodes, setEditRoomCodes] = useState<Record<number, string>>({});
  const [productEdit, setProductEdit] = useState<Record<number, { name: string; category: string; rackLocation: string }>>({});
  const [userEdit, setUserEdit] = useState<
    Record<number, { name: string; email: string; role: string; storeId: string; password: string }>
  >({});

  const loadAll = useCallback(async () => {
    try {
      const [sRes, rRes, pRes, uRes] = await Promise.all([
        fetch("/api/manajer/stores", { cache: "no-store" }),
        fetch("/api/manajer/rooms", { cache: "no-store" }),
        fetch("/api/manajer/products", { cache: "no-store" }),
        fetch("/api/manajer/users", { cache: "no-store" }),
      ]);
      const [sJson, rJson, pJson, uJson] = await Promise.all([
        sRes.json(),
        rRes.json(),
        pRes.json(),
        uRes.json(),
      ]);
      if (!sRes.ok) setError(sJson.error || "Gagal memuat gerai");
      else setStores(sJson.stores);
      if (!rRes.ok) setError(rJson.error || "Gagal memuat bilik");
      else setRoomStores(rJson.stores);
      if (!pRes.ok) setError(pJson.error || "Gagal memuat produk");
      else setProducts(pJson.products);
      if (!uRes.ok) setError(uJson.error || "Gagal memuat akun");
      else setUsers(uJson.users);

      setStoreEdit(
        Object.fromEntries(
          (sJson.stores as Store[] | undefined ?? []).map((s) => [
            s.id,
            { code: s.code, name: s.name, city: s.city ?? "" },
          ])
        )
      );
      setEditRoomCodes(
        Object.fromEntries(
          (rJson.stores as RoomStore[] | undefined ?? []).flatMap((s) =>
            s.rooms.map((r) => [r.id, r.code])
          )
        )
      );
      setProductEdit(
        Object.fromEntries(
          (pJson.products as Product[] | undefined ?? []).map((p) => [
            p.id,
            { name: p.name, category: p.category ?? "", rackLocation: p.rackLocation ?? "" },
          ])
        )
      );
      setUserEdit(
        Object.fromEntries(
          (uJson.users as User[] | undefined ?? []).map((u) => [
            u.id,
            {
              name: u.name,
              email: u.email,
              role: u.role,
              storeId: u.storeId ? String(u.storeId) : "",
              password: "",
            },
          ])
        )
      );
    } catch {
      setError("Tidak dapat terhubung ke server");
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const send = async (url: string, method: string, body?: unknown) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Aksi gagal");
        return null;
      }
      await loadAll();
      return json;
    } catch {
      setError("Tidak dapat terhubung ke server");
      return null;
    } finally {
      setBusy(false);
    }
  };

  // ---------- Gerai ----------
  const addStore = async (e: React.FormEvent) => {
    e.preventDefault();
    const json = await send("/api/manajer/stores", "POST", newStore);
    if (json) {
      setMessage(`Gerai ${json.store.name} ditambahkan.`);
      setNewStore({ code: "", name: "", city: "" });
    }
  };
  const saveStore = async (id: number) => {
    const json = await send(`/api/manajer/stores/${id}`, "PATCH", storeEdit[id]);
    if (json) setMessage("Data gerai disimpan.");
  };
  const deleteStore = async (id: number, name: string) => {
    if (!window.confirm(`Hapus gerai ${name}?`)) return;
    const json = await send(`/api/manajer/stores/${id}`, "DELETE");
    if (json) setMessage("Gerai dihapus.");
  };

  // ---------- Bilik ----------
  const addRoom = async (storeId: number) => {
    const json = await send("/api/manajer/rooms", "POST", { storeId, code: newCodes[storeId] ?? "" });
    if (json) {
      setMessage(`Bilik ${json.room.code} ditambahkan.`);
      setNewCodes((prev) => ({ ...prev, [storeId]: "" }));
    }
  };
  const saveRoom = async (roomId: number) => {
    const json = await send(`/api/manajer/rooms/${roomId}`, "PATCH", { code: editRoomCodes[roomId] ?? "" });
    if (json) setMessage("Kode bilik disimpan.");
  };
  const deleteRoom = async (roomId: number, code: string) => {
    if (!window.confirm(`Hapus Bilik ${code}?`)) return;
    const json = await send(`/api/manajer/rooms/${roomId}`, "DELETE");
    if (json) setMessage(`Bilik ${code} dihapus.`);
  };

  // ---------- Produk ----------
  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const json = await send("/api/manajer/products", "POST", newProduct);
    if (json) {
      setMessage(`Produk ${json.product.name} ditambahkan.`);
      setNewProduct({ name: "", category: "", rackLocation: "" });
    }
  };
  const saveProduct = async (id: number) => {
    const json = await send(`/api/manajer/products/${id}`, "PATCH", productEdit[id]);
    if (json) setMessage("Produk disimpan.");
  };
  const deleteProduct = async (id: number, name: string) => {
    if (!window.confirm(`Hapus produk ${name}?`)) return;
    const json = await send(`/api/manajer/products/${id}`, "DELETE");
    if (json) setMessage("Produk dihapus.");
  };

  // ---------- Akun ----------
  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const json = await send("/api/manajer/users", "POST", {
      ...newUser,
      storeId: Number(newUser.storeId),
    });
    if (json) {
      setMessage(`Akun ${json.user.email} ditambahkan.`);
      setNewUser({ name: "", email: "", password: "", role: "staff", storeId: "" });
    }
  };
  const saveUser = async (id: number) => {
    const edit = userEdit[id];
    const payload: Record<string, unknown> = {
      name: edit.name,
      email: edit.email,
      role: edit.role,
      storeId: Number(edit.storeId),
    };
    if (edit.password) payload.password = edit.password;
    const json = await send(`/api/manajer/users/${id}`, "PATCH", payload);
    if (json) setMessage("Akun disimpan.");
  };
  const toggleUser = async (u: User) => {
    const json = await send(`/api/manajer/users/${u.id}`, "PATCH", { isActive: !u.isActive });
    if (json) setMessage(u.isActive ? "Akun dinonaktifkan." : "Akun diaktifkan.");
  };
  const deleteUser = async (u: User) => {
    if (!window.confirm(`Hapus akun ${u.email}?`)) return;
    const json = await send(`/api/manajer/users/${u.id}`, "DELETE");
    if (json) setMessage("Akun dihapus.");
  };

  const TABS: Array<{ id: Tab; label: string }> = [
    { id: "gerai", label: "Gerai" },
    { id: "bilik", label: "Bilik" },
    { id: "produk", label: "Produk" },
    { id: "akun", label: "Akun Staf & Runner" },
  ];

  const storeName = (id: number | null) => stores.find((s) => s.id === id)?.name ?? "-";

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <Link href="/manajer" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Dashboard Manajer</Link>
          <LogoutButton />
        </div>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3 mb-2">Kelola Data</h1>
        <p className="text-[13px] text-[#666666] mb-5">Data simulasi. Semua validasi dilakukan di server.</p>

        <ManajerNav />

        <div className="flex flex-wrap gap-2 mb-6">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setError(null);
                setMessage(null);
              }}
              className={`min-h-12 px-4 text-[13px] font-semibold uppercase tracking-[0.1em] border ${
                tab === t.id ? "bg-[#D90000] text-white border-[#D90000]" : "bg-white text-[#1B1B1B] border-[#E0E0E0]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && <div className="bg-white border border-[#D90000] text-[#D90000] text-[13px] font-semibold p-4 mb-4" role="alert">{error}</div>}
        {message && <div className="bg-white border border-[#1B6B3A] text-[#1B6B3A] text-[13px] font-semibold p-4 mb-4">{message}</div>}

        {/* ================= GERAI ================= */}
        {tab === "gerai" && (
          <div className="space-y-4">
            {stores.map((s) => {
              const ed = storeEdit[s.id] ?? { code: s.code, name: s.name, city: s.city ?? "" };
              return (
                <section key={s.id} className="bg-white p-5 border border-[#E0E0E0]">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label htmlFor={`store-code-${s.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kode</label>
                      <input
                        id={`store-code-${s.id}`}
                        value={ed.code}
                        onChange={(e) => setStoreEdit({ ...storeEdit, [s.id]: { ...ed, code: e.target.value } })}
                        className="w-40 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`store-name-${s.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Nama</label>
                      <input
                        id={`store-name-${s.id}`}
                        value={ed.name}
                        onChange={(e) => setStoreEdit({ ...storeEdit, [s.id]: { ...ed, name: e.target.value } })}
                        className="w-64 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`store-city-${s.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kota (label)</label>
                      <input
                        id={`store-city-${s.id}`}
                        value={ed.city}
                        onChange={(e) => setStoreEdit({ ...storeEdit, [s.id]: { ...ed, city: e.target.value } })}
                        className="w-36 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => saveStore(s.id)}
                      className="min-h-12 px-4 bg-[#1B1B1B] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteStore(s.id, s.name)}
                      className="min-h-12 px-4 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                    >
                      Hapus
                    </button>
                  </div>
                  <p className="text-[13px] text-[#666666] mt-3">
                    {s.roomCount ?? 0} bilik · kode gerai dipakai di URL /g/{"{kode}"}/antrean
                  </p>
                </section>
              );
            })}

            <form onSubmit={addStore} className="bg-white p-5 border border-[#E0E0E0]">
              <h2 className="text-[17px] font-bold text-[#1B1B1B] mb-3">Tambah Gerai</h2>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="new-store-code" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kode</label>
                  <input
                    id="new-store-code"
                    required
                    value={newStore.code}
                    onChange={(e) => setNewStore({ ...newStore, code: e.target.value })}
                    placeholder="contoh: sanur"
                    className="w-40 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-store-name" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Nama</label>
                  <input
                    id="new-store-name"
                    required
                    value={newStore.name}
                    onChange={(e) => setNewStore({ ...newStore, name: e.target.value })}
                    placeholder="Nama gerai (simulasi)"
                    className="w-64 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-store-city" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kota (label)</label>
                  <input
                    id="new-store-city"
                    value={newStore.city}
                    onChange={(e) => setNewStore({ ...newStore, city: e.target.value })}
                    className="w-36 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-12 px-4 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                >
                  Tambah Gerai
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================= BILIK ================= */}
        {tab === "bilik" && (
          <div className="space-y-6">
            {roomStores.map((s) => (
              <section key={s.id} className="bg-white p-5 border border-[#E0E0E0]">
                <h2 className="text-[17px] font-bold text-[#1B1B1B]">{s.name}</h2>
                <p className="text-[13px] text-[#666666] mb-4">
                  Gerai {s.code} · {s.rooms.length} bilik
                </p>

                <div className="space-y-2 mb-4">
                  {s.rooms.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center gap-3 border border-[#E0E0E0] p-3">
                      <span className="font-semibold text-[#1B1B1B] min-w-20">Bilik {r.code}</span>
                      <span className="text-[13px] text-[#666666] min-w-20">
                        {ROOM_STATUS_TEXT[r.status] ?? r.status}
                      </span>
                      <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666]" htmlFor={`edit-room-${r.id}`}>Kode</label>
                      <input
                        id={`edit-room-${r.id}`}
                        value={editRoomCodes[r.id] ?? r.code}
                        onChange={(e) => setEditRoomCodes({ ...editRoomCodes, [r.id]: e.target.value })}
                        inputMode="numeric"
                        className="w-20 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => saveRoom(r.id)}
                        className="min-h-12 px-4 bg-[#1B1B1B] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteRoom(r.id, r.code)}
                        className="min-h-12 px-4 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                  {s.rooms.length === 0 && <p className="text-[13px] text-[#666666]">Belum ada bilik.</p>}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor={`new-room-${s.id}`} className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666]">Tambah bilik nomor</label>
                  <input
                    id={`new-room-${s.id}`}
                    value={newCodes[s.id] ?? ""}
                    onChange={(e) => setNewCodes({ ...newCodes, [s.id]: e.target.value })}
                    inputMode="numeric"
                    placeholder="1-12"
                    className="w-24 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => addRoom(s.id)}
                    className="min-h-12 px-4 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                  >
                    Tambah Bilik
                  </button>
                </div>
              </section>
            ))}
          </div>
        )}

        {/* ================= PRODUK ================= */}
        {tab === "produk" && (
          <div className="space-y-3">
            {products.map((p) => {
              const ed = productEdit[p.id] ?? { name: p.name, category: p.category ?? "", rackLocation: p.rackLocation ?? "" };
              return (
                <div key={p.id} className="bg-white p-5 border border-[#E0E0E0] flex flex-wrap items-end gap-3">
                  <div>
                    <label htmlFor={`prod-name-${p.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Nama produk</label>
                    <input
                      id={`prod-name-${p.id}`}
                      value={ed.name}
                      onChange={(e) => setProductEdit({ ...productEdit, [p.id]: { ...ed, name: e.target.value } })}
                      className="w-56 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                    />
                  </div>
                  <div>
                    <label htmlFor={`prod-cat-${p.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kategori</label>
                    <input
                      id={`prod-cat-${p.id}`}
                      value={ed.category}
                      onChange={(e) => setProductEdit({ ...productEdit, [p.id]: { ...ed, category: e.target.value } })}
                      className="w-32 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                    />
                  </div>
                  <div>
                    <label htmlFor={`prod-rack-${p.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Lokasi rak</label>
                    <input
                      id={`prod-rack-${p.id}`}
                      value={ed.rackLocation}
                      onChange={(e) => setProductEdit({ ...productEdit, [p.id]: { ...ed, rackLocation: e.target.value } })}
                      className="w-24 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveProduct(p.id)}
                    className="min-h-12 px-4 bg-[#1B1B1B] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deleteProduct(p.id, p.name)}
                    className="min-h-12 px-4 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                  >
                    Hapus
                  </button>
                </div>
              );
            })}

            <form onSubmit={addProduct} className="bg-white p-5 border border-[#E0E0E0]">
              <h2 className="text-[17px] font-bold text-[#1B1B1B] mb-3">Tambah Produk</h2>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="new-prod-name" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Nama produk</label>
                  <input
                    id="new-prod-name"
                    required
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    className="w-56 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-prod-cat" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kategori</label>
                  <input
                    id="new-prod-cat"
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                    className="w-32 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-prod-rack" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Lokasi rak</label>
                  <input
                    id="new-prod-rack"
                    value={newProduct.rackLocation}
                    onChange={(e) => setNewProduct({ ...newProduct, rackLocation: e.target.value })}
                    placeholder="A1"
                    className="w-24 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-12 px-4 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                >
                  Tambah Produk
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ================= AKUN ================= */}
        {tab === "akun" && (
          <div className="space-y-3">
            {users.map((u) => {
              const ed = userEdit[u.id] ?? {
                name: u.name,
                email: u.email,
                role: u.role,
                storeId: u.storeId ? String(u.storeId) : "",
                password: "",
              };
              const active = !!u.isActive;
              return (
                <div key={u.id} className="bg-white p-5 border border-[#E0E0E0]">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label htmlFor={`user-name-${u.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Nama</label>
                      <input
                        id={`user-name-${u.id}`}
                        value={ed.name}
                        onChange={(e) => setUserEdit({ ...userEdit, [u.id]: { ...ed, name: e.target.value } })}
                        className="w-44 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`user-email-${u.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Email</label>
                      <input
                        id={`user-email-${u.id}`}
                        type="email"
                        value={ed.email}
                        onChange={(e) => setUserEdit({ ...userEdit, [u.id]: { ...ed, email: e.target.value } })}
                        className="w-56 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`user-role-${u.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Role</label>
                      <select
                        id={`user-role-${u.id}`}
                        value={ed.role}
                        onChange={(e) => setUserEdit({ ...userEdit, [u.id]: { ...ed, role: e.target.value } })}
                        className="min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] bg-white"
                      >
                        <option value="staff">Staf</option>
                        <option value="runner">Runner</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`user-store-${u.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Gerai</label>
                      <select
                        id={`user-store-${u.id}`}
                        value={ed.storeId}
                        onChange={(e) => setUserEdit({ ...userEdit, [u.id]: { ...ed, storeId: e.target.value } })}
                        className="min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] bg-white"
                      >
                        <option value="">Pilih gerai</option>
                        {stores.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`user-pass-${u.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kata sandi baru (opsional)</label>
                      <input
                        id={`user-pass-${u.id}`}
                        type="password"
                        value={ed.password}
                        onChange={(e) => setUserEdit({ ...userEdit, [u.id]: { ...ed, password: e.target.value } })}
                        placeholder="kosong = tetap"
                        className="w-36 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <span className={`text-[10px] px-2 py-1 font-semibold uppercase tracking-[0.1em] ${active ? "bg-[#DDF1E4] text-[#1B6B3A]" : "bg-[#E0E0E0] text-[#666666]"}`}>
                      {active ? "Aktif" : "Nonaktif"}
                    </span>
                    <span className="text-[13px] text-[#666666]">Gerai saat ini: {storeName(u.storeId)}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => saveUser(u.id)}
                      className="min-h-12 px-4 bg-[#1B1B1B] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleUser(u)}
                      className="min-h-12 px-4 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                    >
                      {active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteUser(u)}
                      className="min-h-12 px-4 bg-white border border-[#1B1B1B] text-[#1B1B1B] text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}

            <form onSubmit={addUser} className="bg-white p-5 border border-[#E0E0E0]">
              <h2 className="text-[17px] font-bold text-[#1B1B1B] mb-3">Tambah Akun Staf / Runner</h2>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="new-user-name" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Nama</label>
                  <input
                    id="new-user-name"
                    required
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    className="w-44 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-user-email" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Email</label>
                  <input
                    id="new-user-email"
                    required
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    placeholder="nama@contoh.test"
                    className="w-56 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-user-password" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Kata sandi</label>
                  <input
                    id="new-user-password"
                    required
                    type="password"
                    minLength={6}
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-36 min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                  />
                </div>
                <div>
                  <label htmlFor="new-user-role" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Role</label>
                  <select
                    id="new-user-role"
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] bg-white"
                  >
                    <option value="staff">Staf</option>
                    <option value="runner">Runner</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-user-store" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">Gerai</label>
                  <select
                    id="new-user-store"
                    required
                    value={newUser.storeId}
                    onChange={(e) => setNewUser({ ...newUser, storeId: e.target.value })}
                    className="min-h-10 border border-[#E0E0E0] px-2 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B] bg-white"
                  >
                    <option value="">Pilih gerai</option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-12 px-4 bg-[#D90000] text-white text-[13px] font-semibold uppercase tracking-[0.1em] disabled:opacity-50"
                >
                  Tambah Akun
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
