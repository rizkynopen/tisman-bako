# Backend Tisman Bako (FastAPI)

API untuk aplikasi Tisman Bako, memakai database PostgreSQL (Supabase) dengan
skema final di folder [`Database/`](../Database) dan kontrak yang sama dengan
mock frontend (`FrontEnd/src/mocks/handlers.ts`).

- Driver database: **pg8000** (pure-Python). `psycopg` diblokir kebijakan
  Application Control di mesin pengembangan ini.
- Auth: **cookie sesi** (`HttpOnly`, `SameSite=Lax`) disimpan di `SessionEntity`.
- Password: bcrypt lewat `crypt()` pgcrypto di database + riwayat di `RiwayatPasswordEntity`.
- Format respons: `{ "ok": true, "data": ... }` / `{ "ok": false, "message": "..." }`.

## Menjalankan

### 1. Backend

```powershell
cd "D:\Programmer\Visual Studio Code\semester 5\PROJECT RPLBO\BackEnd"
if (-not (Test-Path .venv)) { python -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Cek: `http://127.0.0.1:8000/api/health` → `{"ok":true,"data":{"status":"ok"}}`.

### 2. Frontend

```powershell
cd "D:\Programmer\Visual Studio Code\semester 5\PROJECT RPLBO\FrontEnd"
npm run dev
```

- Tidak perlu berkas `.env.local`; frontend selalu memakai backend asli lewat
  proxy `/api` (opsional isi `VITE_API_URL` bila backend tidak di-proxy).
- `vite.config.ts` mem-proxy `/api` ke `http://127.0.0.1:8000` (dev & preview),
  jadi cookie sesi tetap same-origin dan tidak perlu CORS.
- Akun bawaan seed: `budi@gmail.com / Pembeli123` (Pembeli) atau
  `admin / Admin123` (Administrator).

## Konfigurasi (`BackEnd/.env`, diabaikan git)

| Variabel | Wajib | Default | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | ya | — | URI PostgreSQL Supabase (`postgresql://...`) |
| `APP_ENV` | tidak | `development` | |
| `DB_SSL_VERIFY` | tidak | `0` | `1` = verifikasi TLS (produksi). `0` hanya dev (jaringan di mesin ini memakai intercepting proxy sehingga verifikasi sertifikat gagal) |
| `SESSION_COOKIE` | tidak | `tisman_session` | nama cookie sesi |
| `COOKIE_SECURE` | tidak | `0` | `1` bila memakai HTTPS |
| `OTP_DEV_CODE` | tidak | (kosong) | paksa kode OTP untuk pengujian; kosong = kode acak 6 digit yang dicetak ke log server (email belum terhubung) |
| `SECRET_KEY` | tidak | dev secret | tanda tangan token reset password |
| `DB_POOL_SIZE` | tidak | `5` | jumlah maksimum koneksi database yang di-pool |
| `DB_IDLE_CHECK_SECONDS` | tidak | `45` | koneksi idle lebih lama dari ini dicek dulu sebelum dipakai ulang |
| `PUBLIC_CACHE_TTL` | tidak | `60` | umur cache endpoint publik (detik); `0` = nonaktif |

Database saat ini sudah berisi skema final (SQL awal + patch 1–3) dan **seed
minimal**: 2 akun awal, 1 produk per kategori (termasuk 1 paket), 4 varian
tembakau. Belum ada alamat/pesanan/mutasi.

## Endpoint yang tersedia

- **Publik:** `GET /api/health`, `GET /api/beranda`, `GET /api/produk`,
  `GET /api/produk/{id}`, `GET /api/paket`, `GET /api/paket/{id}`
- **Auth:** `POST /api/auth/login`, `POST /api/auth/logout`,
  `POST /api/auth/register`, `POST /api/auth/otp/request`,
  `POST /api/auth/otp/verify`, `POST /api/auth/password/reset`, `GET /api/auth/me`
- **Pembeli:** `GET|PATCH /api/profil`, `GET|POST /api/alamat`,
  `PATCH|DELETE /api/alamat/{id}`, `GET /api/keranjang`,
  `POST /api/checkout/ringkasan`, `POST /api/checkout/pesanan`,
  `GET /api/pembayaran/{kode}`, `POST /api/pembayaran/{kode}/konfirmasi`,
  `GET /api/pesanan`, `GET /api/pesanan/{kode}`, `POST /api/pesanan/{kode}/terima`
- **Admin:** `GET /api/admin/dashboard`, `GET|POST /api/admin/produk`,
  `PATCH|DELETE /api/admin/produk/{id}`, `POST|GET /api/admin/barang-masuk`,
  `POST|GET /api/admin/barang-keluar`, `GET|POST /api/admin/paket`,
  `PATCH|DELETE /api/admin/paket/{id}`, `GET /api/admin/laporan`,
  `GET /api/admin/laporan/omset`, `GET /api/admin/laporan/ekspor`,
  `GET /api/admin/pesanan`,
  `GET /api/admin/pesanan/{kode}`, `PATCH /api/admin/pesanan/{kode}/resi`,
  `POST /api/admin/pesanan/{kode}/batalkan`

## Aturan yang sudah diimplementasikan

- Sesi 60 menit (diperpanjang tiap aktivitas), logout menonaktifkan sesi.
- Registrasi: centang usia 21+, email unik (case-insensitive), password ≥ 8,
  format HP; otomatis membuat alamat utama + riwayat password.
- OTP 3 menit sekali pakai, disimpan sebagai hash; kode acak 6 digit dicetak ke
  log server selama pengiriman email belum terhubung (dapat dipatok lewat
  `OTP_DEV_CODE` untuk pengujian); reset password menolak password yang pernah
  dipakai dan mengakhiri sesi lama.
- Checkout memvalidasi T&C, alamat, kurir, stok item/varian/opsi, lalu membuat
  pesanan + item (snapshot nama/harga/varian) + pembayaran QRIS 15 menit.
- `POST /pembayaran/{kode}/konfirmasi`: pembayaran `Berhasil`, pesanan
  `Diproses`, potong stok item/varian/opsi + mutasi `Penjualan`.
- Pembatalan otomatis setelah 15 menit dan selesai otomatis 7 hari setelah resi
  (dipicu saat endpoint terkait dibuka).
- Admin: CRUD produk, barang masuk/keluar (stok + mutasi + `dicatatOleh`),
  CRUD paket, dashboard, laporan mutasi (dengan `sisa_stok`), laporan omset 6
  bulan (dari pembayaran `Berhasil`, tanpa ongkos kirim), serta ekspor laporan
  `.xlsx` (`GET /api/admin/laporan/ekspor`; 422 bila tidak ada data).
- Admin **Kelola Pesanan**: daftar seluruh pesanan (filter status, cari kode /
  nama / email pembeli), detail pesanan, input nomor resi untuk pesanan
  `Diproses` yang sudah dibayar (`Berhasil`) → status `Dalam Pengiriman`, dan
  batalkan pesanan yang masih `Menunggu Pembayaran` (pembayaran ditandai
  `Kedaluwarsa`). Status `Selesai` tetap hanya lewat konfirmasi pembeli atau
  otomatis 7 hari setelah resi; admin tidak bisa melompati status berjenjang.
- Stok paket disinkronkan dari komponen: `MIN(FLOOR(stok komponen / qty))`.

## Kinerja (penting)

- Backend memakai **pool koneksi** (`pg8000`), jadi tidak melakukan handshake
  TLS+auth (±2–3 detik) ke Supabase di setiap request. Satu koneksi dibuka
  lebih awal saat startup.
- Endpoint publik (`/beranda`, `/produk`, `/produk/{id}`, `/paket`, `/paket/{id}`)
  memakai **cache in-memory 60 detik**. Cache dibuang otomatis ketika produk,
  paket, stok, atau pembayaran berubah, sehingga data tetap segar.
- Region Supabase sangat memengaruhi kecepatan: project di **EU (eu-west-1)**
  memberi round-trip SQL ±200–500 ms, sehingga halaman yang datanya belum
  ter-cache bisa 1–4 detik. Project saat ini sudah memakai region **Singapore
  (ap-southeast-1)**. Jika memakai project baru, jalankan berkas SQL berurutan
  (skema awal → patch 1 → patch 2 → patch 3 → seed), ganti `DATABASE_URL` di
  `BackEnd/.env`, lalu restart backend.

> Sesi login disimpan di tabel `SessionEntity` database. Setelah mengganti
> project database, semua cookie sesi lama menjadi tidak valid — pengguna
> perlu logout/login ulang. Frontend otomatis menghapus sesi lokal dan
> mengalihkan ke `/masuk` bila menerima 401 dari endpoint terproteksi.

## Uji integrasi

```powershell
cd BackEnd
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe tes_integrasi.py
```

Uji memakai satu transaksi yang di-rollback sehingga data awal tidak berubah
(sequence tetap bertambah—perilaku normal PostgreSQL).

## Belum diimplementasikan / batasan

- **Keranjang UI masih localStorage**; backend baru menyediakan `GET /api/keranjang`,
  belum ada endpoint tulis keranjang dan `CartContext` belum dipindah ke API.
- Upload foto belum.
- Pembayaran QRIS masih dikonfirmasi manual tanpa payment gateway; email OTP
  belum tersambung; ongkir masih zona statis
  (`28111`: J&T 10.000/JNE 12.000; lainnya 12.000/14.000).
- `DB_SSL_VERIFY=0` dan `COOKIE_SECURE=0` hanya untuk dev.
