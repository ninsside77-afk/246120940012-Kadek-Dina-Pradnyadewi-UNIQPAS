# PRD: Smart Fitting Room (Uniqlo)

Versi 1.0. Spesifikasi untuk membangun prototipe web sebagai tugas kuliah (Opsi B: sistem informasi lengkap tanpa fitur AI).
Baca seluruh dokumen ini sebelum menulis kode. Aturan kerja dan arahan tampilan ada di `AGENTS.md`.

---

## 1. Ringkasan

| Item | Isi |
|---|---|
| Produk | Sistem antrean virtual dan tiket tukar barang untuk fitting room toko pakaian |
| Studi kasus | Uniqlo, tiga gerai di Bali (nama gerai nyata hanya sebagai label, seluruh data operasional adalah simulasi) |
| Platform | Website responsif, mobile-first, dibuka di browser HP atau laptop |
| Pengguna | Pelanggan (tanpa login), staf fitting room, runner, manajer |
| Bahasa antarmuka | Indonesia |
| Data | Simulasi. Tidak ada data pribadi asli |

Satu kalimat: sistem yang membantu staf menjalankan kebijakan fitting room dengan lebih rapi lewat antrean virtual, pencatatan jumlah barang, dan tiket tukar berstatus, tanpa mengubah kebijakan itu sendiri.

---

## 2. Latar belakang

### 2.1 Konteks
- Uniqlo Indonesia membatasi barang yang boleh dibawa ke fitting room menjadi **3 produk per penggunaan**, berlaku sejak 5 Oktober 2026 (sebelumnya 4), untuk melancarkan operasional dan mengurangi waktu tunggu. Untuk mencoba lebih dari 3, pelanggan mencoba 3 dulu, lalu mengembalikan atau menukar barang lewat staf.
- Penghitungan barang, antrean, dan penukaran barang dilakukan lisan oleh staf.
- Saat toko ramai, hal ini menimbulkan antrean fisik, pelanggan keluar-masuk, dan beban kerja staf.

### 2.2 Masalah yang diselesaikan
1. Pelanggan harus berdiri menunggu giliran dan tidak tahu estimasi waktu menunggu.
2. Jumlah barang dihitung dan ditanyakan berulang secara lisan.
3. Pelanggan yang tidak menemukan yang cocok harus keluar, mencari ukuran atau warna lain sendiri, lalu mengantre lagi.
4. Manajer tidak punya data waktu antre, jam tersibuk, dan beban runner.

### 2.3 Batasan
Sistem tidak mengubah kebijakan dan tidak menambah kapasitas staf. Sistem hanya menyajikan data agar manajer dapat memutuskan.

---

## 3. Tujuan dan cakupan

### 3.1 Tujuan
1. Mengganti antre berdiri dengan antrean virtual yang adil.
2. Mencatat jumlah barang per sesi dan menegakkan batas dari pengaturan.
3. Mengganti komunikasi lisan dengan tiket tukar berstatus.
4. Memberi manajer dashboard antrean, tiket, dan beban runner.

### 3.2 Prinsip desain
- Mendukung kebijakan, bukan mengubahnya. Batas barang dapat diatur karena kebijakan bisa berubah.
- Tidak ada jalur cepat untuk pelanggan yang baru keluar. Semua pelanggan antre dengan urutan yang sama.
- Tukar tidak menambah jumlah barang: barang lama keluar, barang baru masuk.
- Tidak mewajibkan HP: staf dapat membuatkan nomor antrean dan menyebutkannya langsung kepada pelanggan.
- Satu tombol per langkah bagi staf dan runner. Pelanggan cukup satu aksi utama per layar.

### 3.3 Di luar cakupan
Akun pelanggan, pencatatan pengecualian (hamil, lansia, membantu anak), penitipan barang, stok rak sungguhan, pemindaian label atau RFID, pembayaran, pelacakan lokasi, notifikasi push, dan integrasi ke aplikasi atau sistem Uniqlo. Jangan membangun hal-hal ini.

---

## 4. Proses bisnis

### 4.1 Proses saat ini
1. Pelanggan membawa maksimal 3 barang dan antre berdiri di depan fitting room.
2. Staf menghitung barang secara lisan dan mempersilakan masuk saat ada bilik kosong.
3. Pelanggan mencoba. Jika tidak cocok, ia berpakaian dan keluar.
4. Pelanggan mengembalikan atau menukar barang lewat staf, atau mengantre lagi.
5. Pelanggan mencari ukuran atau warna lain sendiri, lalu mengantre lagi.

### 4.2 Proses dengan sistem
1. Pelanggan memindai QR di pintu fitting room dan mengambil nomor antrean, lalu memantau posisinya dari HP sambil melihat-lihat.
2. Staf menekan tombol panggil untuk nomor berikutnya. Halaman status pelanggan berubah menjadi "Giliranmu, menuju bilik N" (disertai getar dan bunyi singkat bila didukung), dan nomor tampil di layar antrean di pintu.
3. Staf mencatat jumlah barang saat pelanggan masuk. Sistem menegakkan batas.
4. Jika tidak cocok, pelanggan menekan "Minta tukar" di halaman status yang sama (tombol aktif saat ia sedang di bilik). Tidak ada QR kedua.
5. Runner menerima tiket, mengambil barang, dan mengubah status: Diminta, Diambil, Diantar (atau Tidak tersedia).
6. Staf menandai selesai. Bilik kembali tersedia.
7. Manajer membaca dashboard dan mengatur kebijakan.

---

## 5. Role dan user story

| Role | Login | Cakupan |
|---|---|---|
| Pelanggan | Tidak | Publik. Dikenali dari token acak di browser dan nomor antrean |
| Staf fitting room (`staff`) | Ya | Satu gerai |
| Runner (`runner`) | Ya | Satu gerai |
| Manajer (`manager`) | Ya | Semua gerai |

**Pelanggan**
- US-01: Ambil nomor antrean dari HP agar tidak perlu berdiri menunggu.
- US-02: Lihat posisi dan estimasi waktu agar bisa mengatur waktu belanja.
- US-03: Minta tukar ukuran, warna, atau produk dari dalam bilik tanpa keluar.
- US-04: Lihat status tiket tukar.
- US-05: Batalkan antrean.
- US-17: Lihat nomor yang sedang dipanggil di layar antrean di pintu.

**Staf**
- US-06: Lihat daftar antrean dan panggil nomor berikutnya ke bilik kosong.
- US-07: Catat jumlah barang yang dibawa masuk.
- US-08: Buatkan nomor antrean untuk pelanggan tanpa HP.
- US-09: Ubah status bilik (tersedia, terisi, ditutup) dan tandai sesi selesai.

**Runner**
- US-10: Lihat tiket tukar dengan nomor bilik, produk, dan lokasi rak.
- US-11: Ubah status tiket.
- US-12: Tandai ukuran tidak tersedia.

**Manajer**
- US-13: Atur batas barang dan pengaturan lain.
- US-14: Lihat dashboard dan riwayat.
- US-15: Kelola gerai, bilik, produk, dan akun.
- US-16: Cetak QR untuk pintu dan bilik.

---

## 6. Status dan alur

**Tiket antrean (`queue_tickets.status`)**
`waiting` lalu `called` lalu `in_room` lalu `done`. Cabang: `cancelled` (dibatalkan pelanggan saat `waiting`), `no_show` (dipanggil tetapi tidak masuk dalam batas waktu).

**Bilik (`rooms.status`)**
`available`, `occupied`, `closed`.

**Tiket tukar (`swap_requests.status`)**
`requested` lalu `picked` lalu `delivered`. Cabang: `unavailable` (dari `requested` atau `picked`), `cancelled` (dari `requested`, oleh pelanggan).

**Perpindahan yang tepat**
- Staf memanggil tiket `waiting` ke bilik `available`: tiket `called`, `room_id` terisi, bilik `occupied`, `called_at` terisi.
- Staf mencatat jumlah barang: tiket `in_room`, `item_count` terisi, `entered_at` terisi.
- Staf menandai selesai: tiket `done`, `finished_at` terisi, bilik `available`.
- No-show: tiket `called` yang tidak menjadi `in_room` dalam `no_show_minutes` menjadi `no_show` dan bilik kembali `available`. Dihitung saat data dibaca.

---

## 7. Kebutuhan fungsional

| ID | Kebutuhan | Role |
|---|---|---|
| FR-01 | Ambil nomor antrean di `/g/{gerai}/antrean`. Format A-001, urutan reset tiap hari per gerai (zona waktu Asia/Jakarta). Browser menyimpan token acak. Satu token hanya boleh punya satu tiket aktif (`waiting`, `called`, `in_room`) per gerai | Pelanggan |
| FR-02 | Halaman status di `/g/{gerai}/status`: nomor, posisi, estimasi waktu, dan pesan giliran. Polling 5 detik. Saat tiket `called`, tampilkan pesan besar "Giliranmu, menuju bilik N" dan, bila browser mendukung, getar serta bunyi singkat (tidak boleh menjadi satu-satunya penanda). Suara aktif setelah pelanggan berinteraksi dengan halaman, misalnya saat mengambil nomor | Pelanggan |
| FR-03 | Batalkan antrean selama berstatus `waiting` | Pelanggan |
| FR-04 | Panggil nomor berikutnya dengan memilih bilik `available` | Staf |
| FR-05 | Catat jumlah barang (1 sampai `max_items_per_session`). Jumlah lebih besar ditolak dengan pesan jelas | Staf |
| FR-06 | Buat antrean manual (`source = staff`) tanpa token pelanggan. Sistem menampilkan nomor yang dibuat agar staf dapat menyebutkannya kepada pelanggan | Staf |
| FR-07 | Ubah status bilik dan tandai sesi selesai | Staf |
| FR-08 | Tombol "Minta tukar" di halaman status, aktif hanya saat tiket `in_room`. Formulir: produk asal, ukuran asal, ukuran tujuan, warna tujuan, dan opsional produk pengganti. Satu tiket boleh memiliki beberapa permintaan aktif (`requested` atau `picked`) sekaligus; batas permintaan aktif per tiket = jumlah barang (`item_count`) pada tiket itu. Permintaan baru ditolak dengan pesan jelas jika batas tercapai atau jika sama persis (produk asal dan ukuran asal sama) dengan permintaan aktif lain pada tiket itu. Penegakan aturan di sisi server | Pelanggan |
| FR-09 | Status tiket tukar tampil otomatis di halaman status (polling 5 detik), dengan batal selama `requested` | Pelanggan |
| FR-10 | Daftar tiket tukar untuk runner (bilik, produk, tujuan, rak). Tombol satu langkah: Ambil, Antar. Tombol "Tidak tersedia" | Runner |
| FR-11 | Login email dan kata sandi untuk staf, runner, dan manajer. Akses dibatasi di sisi server. Staf dan runner hanya mengakses gerainya | Staf, Runner, Manajer |
| FR-12 | No-show otomatis (bagian 6) | Sistem |
| FR-13 | CRUD gerai, bilik, produk, dan akun staf dan runner | Manajer |
| FR-14 | Halaman pengaturan (bagian 8.2) | Manajer |
| FR-15 | Dashboard (bagian 12) termasuk banner peringatan tiket menumpuk | Manajer |
| FR-16 | Riwayat: daftar antrean dan tiket tukar dengan filter tanggal dan gerai | Manajer |
| FR-17 | Halaman cetak QR untuk pintu fitting room (ambil antrean) | Manajer |
| FR-18 | Layar antrean publik di `/g/{gerai}/layar` untuk tablet atau TV di pintu: nomor yang sedang dipanggil beserta bilik (font sangat besar) dan tiga nomor berikutnya. Tanpa login, polling 5 detik | Publik |

---

## 8. Aturan bisnis

### 8.1 Aturan
- Nomor antrean tidak bisa dilompati. Urutan sama untuk semua pelanggan, termasuk antrean manual.
- Posisi = jumlah tiket `waiting` di gerai dan hari yang sama dengan nomor lebih kecil.
- Estimasi menit = posisi dikali `avg_session_minutes`, dibagi jumlah bilik yang tidak `closed`, dibulatkan ke atas.
- Tiket tukar hanya dapat dibuat untuk tiket `in_room`.
- Tukar tidak mengubah `item_count`.
- Satu tiket antrean boleh memiliki beberapa permintaan tukar aktif (`requested` atau `picked`) sekaligus. Batas permintaan aktif per tiket = jumlah barang (`item_count`) pada tiket itu; permintaan baru ditolak dengan pesan jelas jika batas tercapai.
- Permintaan tukar yang sama persis (produk asal dan ukuran asal sama) dengan permintaan aktif lain pada tiket itu ditolak, untuk mencegah duplikat.
- Penegakan batas permintaan aktif dan pencegahan duplikat dilakukan di sisi server.
- Tiket tukar `unavailable` ditampilkan jelas ke pelanggan.
- Tiket aktif per runner = jumlah tiket tukar `requested` atau `picked` di gerai, dibagi jumlah runner aktif (`users.is_active`). Jika melebihi `ticket_alert_threshold`, dashboard menampilkan banner peringatan.

### 8.2 Pengaturan per gerai (dapat diubah manajer)

| Pengaturan | Nilai awal | Keterangan |
|---|---|---|
| `max_items_per_session` | 3 | Batas barang per masuk |
| `avg_session_minutes` | 8 | Dasar estimasi waktu antre |
| `no_show_minutes` | 10 | Batas waktu setelah dipanggil |
| `ticket_alert_threshold` | 5 | Batas tiket aktif per runner |

Perubahan pengaturan berlaku pada aksi berikutnya tanpa mengubah kode.

---

## 9. Kebutuhan non-fungsional dan privasi

| ID | Kebutuhan |
|---|---|
| NFR-01 | Mobile-first (390 px), rapi juga di laptop |
| NFR-02 | Halaman utama pelanggan dimuat di bawah 3 detik pada koneksi biasa |
| NFR-03 | Kata sandi disimpan sebagai hash. Tidak ada kunci atau kata sandi di repository |
| NFR-04 | Pembatasan akses di sisi server, bukan hanya menyembunyikan menu |
| NFR-05 | Pelanggan tidak menyimpan nama, nomor HP, atau lokasi. Hanya token acak dan nomor antrean |
| NFR-06 | Semua data operasional adalah simulasi. Nama gerai hanya label studi kasus, jumlah bilik dan angka lain bukan data sebenarnya |
| NFR-07 | Kode sederhana dan mudah dijelaskan |
| NFR-08 | Notifikasi giliran hanya bekerja saat halaman status terbuka. Tidak memakai push atau layanan pihak ketiga |

Pada demo, QR boleh berupa gambar QR di layar atau tautan langsung. Jika dijalankan lokal, demo memakai beberapa jendela browser pada satu laptop (pelanggan, staf, runner, dan layar antrean).

---

## 10. Model data

```mermaid
erDiagram
    stores ||--o{ rooms : has
    stores ||--o{ users : employs
    stores ||--|| settings : has
    stores ||--o{ queue_tickets : receives
    rooms ||--o{ queue_tickets : serves
    queue_tickets ||--o{ swap_requests : creates
    products ||--o{ swap_requests : "asal"
    products ||--o{ swap_requests : "pengganti"
    users ||--o{ swap_requests : handles

    stores { int id PK string code string name string city }
    rooms { int id PK int store_id FK string code string status }
    users { int id PK string name string email string password_hash string role int store_id FK bool is_active }
    settings { int id PK int store_id FK int max_items_per_session int avg_session_minutes int no_show_minutes int ticket_alert_threshold }
    queue_tickets { int id PK int store_id FK int room_id FK string number string status string source string device_token int item_count datetime created_at datetime called_at datetime entered_at datetime finished_at }
    products { int id PK string name string category string rack_location }
    swap_requests { int id PK int ticket_id FK int product_id FK int to_product_id FK string from_size string to_size string to_color string note int runner_id FK string status datetime requested_at datetime picked_at datetime delivered_at }
```

Keterangan:
- `queue_tickets.source`: `self` atau `staff`. Untuk `staff`, `device_token` boleh kosong.
- `swap_requests.to_product_id` kosong jika hanya ganti ukuran atau warna pada produk yang sama.
- `users.role`: `staff`, `runner`, `manager`. Manajer tidak terikat satu gerai (`store_id` kosong).
- `rooms.status`: `available`, `occupied`, `closed`.
- `rooms.code`: nomor bilik berupa angka 1 sampai jumlah bilik gerai (maksimal 12), unik per gerai. Di antarmuka ditampilkan sebagai 'Bilik 4'.

Relasi dan nama tabel harus mengikuti ERD ini. Kolom status memakai teks biasa, bukan tipe enum khusus database.

---

## 11. Halaman dan rute

| No | Rute | Halaman | Role |
|---|---|---|---|
| 1 | `/g/{gerai}/antrean` | Ambil antrean | Pelanggan |
| 2 | `/g/{gerai}/status` | Status antrean, giliran, dan minta tukar | Pelanggan |
| 3 | `/g/{gerai}/layar` | Layar antrean (tablet atau TV di pintu) | Publik |
| 4 | `/login` | Login | Staf, Runner, Manajer |
| 5 | `/staf/{gerai}` | Antrean: panggil, catat barang, antrean manual, status bilik | Staf |
| 6 | `/runner/{gerai}` | Daftar tiket tukar | Runner |
| 7 | `/manajer` | Dashboard | Manajer |
| 8 | `/manajer/pengaturan` | Pengaturan kebijakan | Manajer |
| 9 | `/manajer/kelola` | Kelola gerai, bilik, produk, akun | Manajer |
| 10 | `/manajer/qr` | Cetak QR pintu | Manajer |
| 11 | `/manajer/riwayat` | Riwayat harian | Manajer |

---

## 12. Dashboard

- Rata-rata waktu antre (dari `created_at` ke `called_at`) dan jumlah antrean aktif.
- Lama pemakaian bilik (dari `entered_at` ke `finished_at`).
- Jumlah antrean per jam, dengan jam tersibuk ditandai.
- Jumlah tiket tukar per status dan rata-rata waktu dari `requested_at` ke `delivered_at`.
- Produk yang paling sering ditukar.
- Tiket aktif per runner dan banner peringatan bila melebihi `ticket_alert_threshold`.
- Filter tanggal dan gerai.

---

## 13. Pengujian (kriteria penerimaan)

| ID | Skenario | Hasil |
|---|---|---|
| T-01 | Buka halaman manajer tanpa login | Diarahkan ke login |
| T-02 | Staf gerai A mencoba mengubah data gerai B | Ditolak |
| T-03 | Pelanggan mengambil antrean | Nomor muncul dan posisi benar |
| T-04 | Staf memanggil antrean berikutnya | Status `called`, pelanggan melihat "Giliranmu" |
| T-05 | Staf mencatat barang ke-4 saat batas 3 | Ditolak |
| T-06 | Manajer mengubah batas dari 3 menjadi 4 | Penegakan batas mengikuti pada aksi berikutnya |
| T-07 | Pelanggan membuat permintaan tukar dari halaman status saat tiketnya `in_room` | Permintaan muncul di halaman runner |
| T-08 | Runner mengubah status menjadi `delivered` | Status di sisi pelanggan berubah tanpa memuat ulang manual |
| T-09 | Runner menandai `unavailable` | Pelanggan melihat status tidak tersedia |
| T-10 | Staf membuat antrean manual tanpa HP | Nomor masuk daftar dan bisa dipanggil |
| T-11 | Dipanggil tetapi tidak masuk dalam `no_show_minutes` | Tiket `no_show`, bilik `available` |
| T-12 | Tiket aktif per runner melebihi ambang | Banner peringatan muncul |
| T-13 | Pelanggan dengan tiket aktif mencoba mengambil nomor kedua di gerai yang sama | Ditolak |
| T-14 | Dashboard setelah data seed | Angka sesuai data |
| T-15 | Staf memanggil sebuah nomor | Layar antrean menampilkan nomor dan bilik, halaman status pelanggan berubah |
| T-16 | Pelanggan menekan minta tukar saat tiket masih `waiting` | Tombol tidak aktif atau permintaan ditolak |
| T-17 | Tiket dengan 3 barang dapat memiliki 3 permintaan aktif, permintaan ke-4 ditolak | 3 permintaan aktif diterima, permintaan ke-4 ditolak dengan pesan jelas |
| T-18 | Permintaan yang sama persis (produk asal dan ukuran asal sama) diajukan saat permintaan aktif yang sama masih ada | Permintaan ditolak |
| T-19 | Setelah satu permintaan selesai, permintaan baru boleh dibuat | Permintaan baru diterima selama masih di bawah batas |
| T-20 | Memanggil antrean ke bilik 12 di Uniqlo Beachwalk | Halaman status menampilkan "bilik 12" dan layar antrean menampilkan bilik 12 |
| T-21 | Daftar bilik di halaman staf | Berurutan 1 sampai 12 |

---

## 14. Teknologi (gratis)

| Komponen | Pilihan |
|---|---|
| Framework | Next.js (frontend dan backend) |
| Database | SQLite lokal untuk pengembangan, diakses lewat ORM (Prisma atau Drizzle, pilih yang paling sederhana dan jelaskan alasannya). Harus dapat dipindah ke Postgres (misalnya Neon lewat dashboard Vercel) hanya dengan mengganti konfigurasi |
| Autentikasi | Login email dan kata sandi sederhana, sesi lewat cookie |
| Pembaruan | Polling 5 detik |
| QR | Pustaka pembuat QR gratis di sisi aplikasi |
| Hosting | Opsional: Vercel, jika dipindah ke Postgres. Alternatif: tanpa deploy, dengan petunjuk instalasi lokal di README |
| Versi kode | Git dan GitHub |

- No-show dihitung saat data dibaca, bukan lewat tugas terjadwal.
- Rahasia di `.env` (masuk `.gitignore`). Sediakan `.env.example` tanpa nilai asli.
- README berisi cara menjalankan lokal, koneksi database, akun demo, dan cara mengisi data seed. README harus cukup jelas agar aplikasi dapat dijalankan dari folder baru.
- Alamat database lewat variabel `DATABASE_URL` di `.env`, tidak ditulis di kode.
- Hindari fitur khusus satu database (misalnya tipe enum). Kolom status memakai teks biasa.
- Jangan memakai layanan atau database lain (Supabase, Firebase, dan sejenisnya) tanpa persetujuan pemilik proyek.
- Keputusan deploy ke Vercel diambil di akhir, setelah fitur selesai.

---

## 15. Data seed

Sediakan satu skrip yang dapat dijalankan ulang:
- 3 gerai di Bali sebagai label studi kasus: "Uniqlo Living World Denpasar" (kode `living-world`, 6 bilik), "Uniqlo Icon Bali Mall" (kode `icon-bali`, 9 bilik), dan "Uniqlo Beachwalk" (kode `beachwalk`, 12 bilik). Jumlah bilik dan semua angka adalah simulasi, bukan data sebenarnya. Jangan membuat alamat atau informasi gerai lain.
- Bilik diberi nomor 1 sampai jumlah bilik masing-masing gerai.
- Akun demo: `manajer@contoh.test`, `staf-lw@contoh.test`, `runner-lw@contoh.test` (dan padanan untuk dua gerai lain, misalnya `staf-ib` dan `runner-ib`), semua dengan kata sandi demo `demo1234`.
- 16 produk contoh dengan nama generik (misalnya kemeja flanel, celana chino, kaus katun, jaket ringan, kardigan, rok plisket) dan lokasi rak (A1 sampai D4). Jangan memakai nama lini produk atau merek dagang.
- Pengaturan awal sesuai bagian 8.2.
- Riwayat 7 hari: antrean dan tiket tukar dengan kepadatan lebih tinggi sekitar pukul 12.00 sampai 14.00 dan 17.00 sampai 20.00, dan lebih ramai pada akhir pekan. Sekitar sepertiga sesi memiliki satu atau lebih tiket tukar.
- Angka seed mengikuti asumsi simulasi agar konsisten dengan laporan:
  - rata-rata waktu antre sekitar 4 sampai 5 menit pada jam sibuk dan kurang dari 1 menit pada jam sepi;
  - lama pemakaian bilik rata-rata sekitar 8 menit;
  - waktu tiket tukar dari `requested` ke `delivered` rata-rata sekitar 5 menit (variasi 3 sampai 8 menit);
  - sebagian kecil tiket tukar berstatus `unavailable` dan sebagian kecil antrean berstatus `no_show` atau `cancelled`, agar dashboard menampilkan variasi.
- Data ini adalah simulasi, bukan hasil pengukuran. Cantumkan keterangan itu di README dan di halaman dashboard (misalnya "Data simulasi").

---

## 16. Catatan desain

- Tiket tukar dapat menumpuk jika runner sedikit. Dashboard menampilkan beban runner agar manajer dapat bertindak.
- Sistem hanya sebaik input staf. Jaga langkah staf sesedikit mungkin.
- Antrean manual menjamin pelanggan tanpa HP tetap terlayani.
- Jangan menambah aturan baru di luar dokumen ini (jalur cepat, prioritas, pengecualian).

---

## 17. Arahan tampilan

Gaya terinspirasi merek Uniqlo, tanpa logo atau wordmark, dan bukan salinan aplikasi resmi.
- Mobile-first (lebar 390 px), lalu rapi di laptop. Bahasa Indonesia, label singkat.
- Latar putih atau abu sangat muda (`#F5F5F5`), teks hitam (`#14171F`), satu aksen merah (`#D90000`) untuk tombol utama dan progres, teks putih di atas merah. Garis kartu `#E1E4EA`.
- Status memakai label kecil berwarna: hijau (`#1B6B3A` di atas `#DDF1E4`) untuk selesai atau sedang dipakai, kuning (`#7A5200` di atas `#FCEBC8`) untuk diproses, abu untuk netral.
- Font Inter. Tombol minimal 48 px. Kartu bersudut 14 px dengan garis tipis. Kontras teks memadai dan fokus tombol terlihat.
- Halaman pelanggan: satu aksi utama per layar, teks besar, bisa dipakai sambil berdiri. Halaman status menampilkan nomor antrean sangat besar, posisi, estimasi, dan progres. Saat giliran tiba, tampilan berubah jelas dengan pesan besar.
- Layar antrean: kontras tinggi, nomor yang dipanggil sangat besar beserta bilik, dan tiga nomor berikutnya.
- Staf dan runner: kartu berisi satu tombol per langkah, label status berwarna.
- Dashboard: kartu metrik, grafik batang per jam yang sederhana, banner peringatan tiket menumpuk, dan keterangan "Data simulasi".

---

## 18. Tahapan pembangunan

Kerjakan satu tahap per instruksi, uji, lalu commit sebelum lanjut.

| Tahap | Isi | Kebutuhan |
|---|---|---|
| T0 | Setup proyek, `.env.example`, `.gitignore`, README awal | - |
| T1 | Skema database sesuai bagian 10 dan skrip seed (bagian 15) | - |
| T2 | Login tiga role dan pembatasan akses | FR-11, NFR-04 |
| T3 | Antrean pelanggan dan staf, layar antrean | FR-01 sampai FR-07, FR-12, FR-18 |
| T4 | Tiket tukar: tombol di halaman status dan halaman runner | FR-08 sampai FR-10 |
| T5 | Manajer: CRUD, pengaturan, cetak QR | FR-13, FR-14, FR-17 |
| T6 | Dashboard dan riwayat | FR-15, FR-16 |
| T7 | Pengujian bagian 13, perapian, README, uji instalasi dari folder baru. Deploy ke Vercel bersifat opsional dan membutuhkan pindah ke Postgres | Semua |

Jika waktu terbatas, selesaikan T0 sampai T4 dan T6 lebih dulu.
