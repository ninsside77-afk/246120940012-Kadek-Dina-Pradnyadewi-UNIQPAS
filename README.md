# UAS Smart Fitting Room (Uniqlo)

Prototipe web antrean virtual dan tiket tukar fitting room (studi kasus: tiga gerai Uniqlo di Bali sebagai label simulasi).

## Teknologi

- **Next.js 16** (App Router) + React 19 + TypeScript
- **Tailwind CSS v4** (via `@tailwindcss/turbopack`)
- **Drizzle ORM** + **@neondatabase/serverless** (Neon Postgres, driver `neon-http`)
- Autentikasi sederhana: sesi cookie httpOnly + kata sandi di-hash (scrypt)
- Pembaruan status: polling 5 detik (tanpa realtime)

**Kenapa Drizzle?** Lebih ringan dan sederhana: skema dan query ditulis dalam TypeScript, tanpa langkah generate client seperti Prisma. Skema memakai kolom teks biasa (tanpa tipe enum khusus database) sehingga tetap mudah dirawat di Postgres.

## Prasyarat

- Node.js 20.9 atau lebih baru (disarankan 22/24) dan npm.
- Database Neon Postgres. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` dengan connection string Postgres dari Neon. Jangan commit file `.env`.

## Menjalankan di Lokal (dari folder baru)

```powershell
npm install
# Salin .env.example menjadi .env, lalu isi DATABASE_URL (Neon Postgres)
npm run db:seed   # menjalankan migrasi + mengisi data simulasi 7 hari jika database kosong
npm run dev
```

Buka `http://localhost:3000`.

Untuk mode produksi lokal:

```powershell
npm run build
npm run start
```

Catatan:
- `DATABASE_URL` di `.env` berisi connection string Postgres (Neon). `.env` dimuat otomatis oleh Next.js; `drizzle.config.ts` memuatnya dengan `process.loadEnvFile()`; skrip seed dijalankan dengan `node --env-file=.env`.
- `npm run db:seed` menjalankan migrasi Postgres di `drizzle/` lalu mengisi data simulasi 7 hari (termasuk riwayat 7 hari, antrean aktif hari ini, dan contoh tiket tukar) **hanya jika database masih kosong**. Seed tidak pernah menghapus data; jika database sudah berisi data, seed dilewati.
- `npm run db:migrate` hanya menjalankan migrasi tanpa seed.
- Kata sandi akun demo saat seed diambil dari `SEED_MANAGER_PASSWORD` (manajer) dan `SEED_STAFF_PASSWORD` (staf & runner); jika tidak diisi, default `demo1234`.

## Akun Demo

Kata sandi default: `demo1234` (dapat diubah lewat `SEED_MANAGER_PASSWORD` / `SEED_STAFF_PASSWORD` sebelum menjalankan seed).

| Peran | Email | Gerai |
|---|---|---|
| Manajer | `manajer@contoh.test` | semua gerai |
| Staf | `staf-lw@contoh.test` | `living-world` |
| Runner | `runner-lw@contoh.test` | `living-world` |
| Staf | `staf-ib@contoh.test` | `icon-bali` |
| Runner | `runner-ib@contoh.test` | `icon-bali` |
| Staf | `staf-bw@contoh.test` | `beachwalk` |
| Runner | `runner-bw@contoh.test` | `beachwalk` |

Pelanggan tidak login: cukup buka halaman gerai. Token acak perangkat disimpan di `localStorage` browser.

## Rute

| Rute | Keterangan |
|---|---|
| `/` | Beranda pilihan gerai |
| `/g/{gerai}/antrean` | Ambil nomor antrean pelanggan |
| `/g/{gerai}/status` | Status antrean, giliran, batalkan |
| `/g/{gerai}/layar` | Layar antrean publik (tablet/TV) |
| `/login` | Login staf / runner / manajer |
| `/staf/{gerai}` | Panel staf: panggil, catat barang, selesaikan, antrean manual, status bilik |
| `/runner/{gerai}` | Panel runner: daftar tiket tukar, Ambil / Antar / Tidak tersedia |
| `/manajer` | Dashboard manajer |
| `/manajer/kelola` | CRUD gerai, bilik (1–12 per gerai), produk, akun staf/runner |
| `/manajer/pengaturan` | Pengaturan kebijakan per gerai |
| `/manajer/qr` | Cetak QR pintu fitting room (ambil antrean) |
| `/manajer/riwayat` | Riwayat antrean dan tiket tukar dengan filter tanggal & gerai |

Kode gerai: `living-world` (6 bilik), `icon-bali` (9 bilik), `beachwalk` (12 bilik).

## Alur Singkat

1. Pelanggan membuka `/g/living-world/antrean`, menekan **Ambil Nomor Antrean** → dapat nomor `A-xxx`, posisi, estimasi.
2. Staf login → `/staf/living-world` → pilih **bilik bernomor yang tersedia** (mis. "Bilik 4"), lalu tekan **Panggil ke Bilik 4** untuk memanggil antrean tertua ke bilik itu.
3. Halaman status pelanggan berubah menjadi "Giliranmu, menuju bilik 4" (plus getar/bunyi bila didukung browser) dan layar antrean menampilkan nomor + "Bilik 4".
4. Staf mencatat jumlah barang (maks 3, mengikuti pengaturan) → tiket `in_room`; **Selesaikan Sesi** membebaskan bilik.
5. Saat `in_room`, pelanggan menekan **Minta Tukar** di halaman status (produk asal, ukuran asal/tujuan, warna tujuan, produk pengganti opsional). Satu tiket boleh punya beberapa permintaan aktif (`requested`/`picked`) sebanyak jumlah barang (`item_count`); permintaan duplikat (produk asal dan ukuran asal sama) ditolak. Pelanggan bisa membatalkan tiap permintaan yang berstatus `requested`.
6. Runner login → `/runner/living-world` melihat tiket tukar (nomor, bilik, produk + rak, tujuan) lalu menekan **Ambil** → **Antar**, atau **Tidak tersedia**. Status di halaman pelanggan berubah otomatis (polling 5 detik).
7. No-show dihitung otomatis saat data dibaca: tiket `called` lebih dari 10 menit kembali jadi `no_show` dan bilik `available`.

## Struktur Penting

```
src/
  app/
    page.tsx, login/page.tsx, layout.tsx, globals.css
    g/[gerai]/antrean|status|layar/page.tsx   # halaman pelanggan
    staf/[gerai]/page.tsx, runner/[gerai]/page.tsx
    manajer/page.tsx, manajer/kelola|pengaturan|qr|riwayat/page.tsx
    api/queue/[gerai]/route.ts     # ambil/batal/status antrean (+ info tiket tukar)
    api/swap/[gerai]/route.ts      # pelanggan membuat/membatalkan tiket tukar
    api/runner/[gerai]/route.ts    # runner: daftar & ubah status tiket tukar
    api/display/[gerai]/route.ts   # data layar antrean
    api/staff/[gerai]/route.ts     # aksi staf
    api/manajer/*                  # dashboard, riwayat, gerai, bilik, produk, akun, pengaturan
    api/auth/login|logout/route.ts
  db/schema.ts, db/index.ts        # skema Drizzle (pg-core) + koneksi Neon Postgres
  lib/auth.ts, lib/queue.ts, lib/jakarta.ts, lib/room-code.ts, lib/manager-auth.ts
  middleware.ts                    # pembatasan akses per role & gerai
scripts/seed.mjs                   # seed data simulasi (hanya jika database kosong)
drizzle/                           # migrasi SQL Postgres
```

## Pengujian

Seluruh kriteria penerimaan PRD bagian 13 (**T-01 s.d. T-21**) telah diuji pada database seed bersih:
- Pembatasan akses & role (T-01, T-02), antrean & panggilan (T-03, T-04, T-13, T-15), batas barang & pengaturan (T-05, T-06), antrean manual & no-show (T-10, T-11)
- Tiket tukar: buat dari status, runner Ambil/Antar/Tidak tersedia, polling status pelanggan, batas permintaan aktif, anti-duplikat, permintaan baru setelah selesai (T-07, T-08, T-09, T-16, T-17, T-18, T-19)
- Dashboard, banner peringatan tiket menumpuk, riwayat, angka sesuai data seed (T-12, T-14)
- Bilik bernomor 1–12: pemanggilan ke bilik 12 Beachwalk dan urutan daftar bilik (T-20, T-21)

Instalasi dari folder baru (`npm install`, `npm run db:seed`, `npm run build`, `npm run start`) juga sudah diuji dan berhasil.

## Deploy (Opsional)

Aplikasi sudah memakai Neon Postgres, jadi siap di-deploy ke Vercel:
1. Hubungkan repo GitHub ke Vercel, lalu sambungkan database Neon dan pastikan `DATABASE_URL` tersedia di environment Vercel (opsional: `SEED_MANAGER_PASSWORD` dan `SEED_STAFF_PASSWORD`).
2. Jalankan migrasi dan seed sekali ke database tersebut: `npm run db:migrate` lalu `npm run db:seed` (dengan `.env` yang berisi `DATABASE_URL`).
3. Deploy.

Karena semua kolom status memakai teks biasa (bukan tipe enum khusus database), skema tetap sederhana dan portabel.

## Catatan

- Semua data adalah **simulasi**; nama gerai hanya label studi kasus. Tidak ada data pribadi asli.
- Tahap yang sudah selesai: T0 (setup), T1 (database + seed), T2 (login tiga role + pembatasan akses), T3 (antrean pelanggan, staf, layar antrean), T4 (tiket tukar), T5 (CRUD gerai/bilik/produk/akun, pengaturan per gerai, cetak QR pintu), T6 (dashboard metrik + banner peringatan tiket menumpuk + riwayat), T7 (pengujian T-01 s.d. T-21, README final, uji instalasi folder baru).
- Data seed menyertakan contoh tiket tukar `requested` untuk gerai `living-world` (tiket A-002, Bilik 2) agar halaman runner langsung bisa dicoba.
- Bilik ditampilkan sebagai "Bilik 4" (kode angka 1–12), bukan kode huruf.
