"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import ManajerNav from "@/components/ManajerNav";

type SettingsValues = {
  maxItemsPerSession: number;
  avgSessionMinutes: number;
  noShowMinutes: number;
  ticketAlertThreshold: number;
};

type StoreSetting = {
  id: number;
  code: string;
  name: string;
  settings: SettingsValues;
};

const FIELDS: Array<{ key: keyof SettingsValues; label: string; hint: string }> = [
  { key: "maxItemsPerSession", label: "Batas barang per sesi", hint: "1–20 · default 3" },
  { key: "avgSessionMinutes", label: "Rata-rata lama sesi (menit)", hint: "1–120 · default 8" },
  { key: "noShowMinutes", label: "Batas waktu no-show (menit)", hint: "1–120 · default 10" },
  { key: "ticketAlertThreshold", label: "Ambang tiket aktif per runner", hint: "1–100 · default 5" },
];

export default function PengaturanPage() {
  const [stores, setStores] = useState<StoreSetting[]>([]);
  const [form, setForm] = useState<Record<number, Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/manajer/settings", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memuat pengaturan");
        return;
      }
      setStores(json.stores);
      const next: Record<number, Record<string, string>> = {};
      for (const s of json.stores as StoreSetting[]) {
        next[s.id] = {
          maxItemsPerSession: String(s.settings.maxItemsPerSession),
          avgSessionMinutes: String(s.settings.avgSessionMinutes),
          noShowMinutes: String(s.settings.noShowMinutes),
          ticketAlertThreshold: String(s.settings.ticketAlertThreshold),
        };
      }
      setForm(next);
    } catch {
      setError("Tidak dapat terhubung ke server");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (storeId: number) => {
    setBusyId(storeId);
    setError(null);
    setMessage(null);
    try {
      const f = form[storeId] ?? {};
      const res = await fetch("/api/manajer/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          maxItemsPerSession: Number(f.maxItemsPerSession),
          avgSessionMinutes: Number(f.avgSessionMinutes),
          noShowMinutes: Number(f.noShowMinutes),
          ticketAlertThreshold: Number(f.ticketAlertThreshold),
        }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || "Gagal menyimpan pengaturan");
      else {
        setMessage("Pengaturan disimpan dan berlaku pada aksi berikutnya.");
        await load();
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="min-h-screen bg-white p-5 sm:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between">
          <Link href="/manajer" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666]">← Dashboard Manajer</Link>
          <LogoutButton />
        </div>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#1B1B1B] mt-3 mb-2">Pengaturan Kebijakan</h1>
        <p className="text-[13px] text-[#666666] mb-5">
          Pengaturan per gerai. Perubahan berlaku pada aksi berikutnya tanpa mengubah kode. Data simulasi.
        </p>

        <ManajerNav />

        {error && <div className="bg-white border border-[#D90000] text-[#D90000] text-[13px] font-semibold p-4 mb-4" role="alert">{error}</div>}
        {message && <div className="bg-white border border-[#1B6B3A] text-[#1B6B3A] text-[13px] font-semibold p-4 mb-4">{message}</div>}

        <div className="space-y-5">
          {stores.map((s) => {
            const f = form[s.id] ?? {};
            return (
              <section key={s.id} className="bg-white p-5 border border-[#E0E0E0]">
                <h2 className="text-[17px] font-bold text-[#1B1B1B]">{s.name}</h2>
                <p className="text-[13px] text-[#666666] mb-4">Gerai {s.code}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {FIELDS.map((field) => (
                    <div key={field.key}>
                      <label htmlFor={`${field.key}-${s.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#666666] mb-2">
                        {field.label}
                      </label>
                      <input
                        id={`${field.key}-${s.id}`}
                        type="number"
                        min={1}
                        value={f[field.key] ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, [s.id]: { ...f, [field.key]: e.target.value } })
                        }
                        className="w-full min-h-12 border border-[#E0E0E0] px-3 text-[15px] text-[#1B1B1B] focus:outline-none focus:border-[#1B1B1B]"
                      />
                      <p className="text-[12px] text-[#666666] mt-2">{field.hint}</p>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => save(s.id)}
                  className="mt-5 min-h-12 w-full px-4 bg-[#D90000] text-white text-[14px] font-semibold disabled:opacity-50"
                >
                  {busyId === s.id ? "Menyimpan..." : `Simpan Pengaturan ${s.name}`}
                </button>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
