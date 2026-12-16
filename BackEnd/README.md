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

- `FrontEnd/.env.local` (diabaikan git) sudah berisi `VITE_USE_MOCK=false`;
  tanpa itu frontend memakai data mock. Contoh ada di `FrontEnd/.env.example`.
- `vite.config.ts` mem-proxy `/api` ke `http://127.0.0.1:8000` (dev & preview),
  jadi cookie sesi tetap same-origin dan tidak perlu CORS.
- Login demo: `budi@gmail.com / Pembeli123` atau `admin / Admin123`.

## Konfigurasi (`BackEnd/.env`, diabaikan git)

| Variabel | Wajib | Default | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | ya | — | URI PostgreSQL Supabase (`postgresql://...`) |
| `APP_ENV` | tidak | `development` | |
| `DB_SSL_VERIFY` | tidak | `0` | `1` = verifikasi TLS (produksi). `0` hanya dev (jaringan di mesin ini memakai intercepting proxy sehingga verifikasi sertifikat gagal) |
| `SESSION_COOKIE` | tidak | `tisman_session` | nama cookie sesi |
| `COOKIE_SECURE` | tidak | `0` | `1` bila memakai HTTPS |
| `OTP_DEV_CODE` | tidak | `123456` | kode OTP mode dev (email belum terhubung) |
| `SECRET_KEY` | tidak | dev secret | tanda tangan token reset password |
| `DB_POOL_SIZE` | tidak | `5` | jumlah maksimum koneksi database yang di-pool |
| `DB_IDLE_CHECK_SECONDS` | tidak | `45` | koneksi idle lebih lama dari ini dicek dulu sebelum dipakai ulang |
| `PUBLIC_CACHE_TTL` | tidak | `60` | umur cache endpoint publik (detik); `0` = nonaktif |

Database saat ini sudah berisi skema final (SQL awal + patch 1–3) dan **seed
minimal**: 2 akun demo, 1 produk per kategori (termasuk 1 paket), 4 varian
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
  `GET /api/pembayaran/{kode}`, `POST /api/pembayaran/{kode}/simulasi-lunas`,
  `GET /api/pesanan`, `GET /api/pesanan/{kode}`, `POST /api/pesanan/{kode}/terima`
- **Admin:** `GET /api/admin/dashboard`, `GET|POST /api/admin/produk`,
  `PATCH|DELETE /api/admin/produk/{id}`, `POST|GET /api/admin/barang-masuk`,
  `POST|GET /api/admin/barang-keluar`, `GET|POST /api/admin/paket`,
  `PATCH|DELETE /api/admin/paket/{id}`, `GET /api/admin/laporan`,
  `GET /api/admin/laporan/omset`

## Aturan yang sudah diimplementasikan

- Sesi 60 menit (diperpanjang tiap aktivitas), logout menonaktifkan sesi.
- Registrasi: centang usia 21+, email unik (case-insensitive), password ≥ 8,
  format HP; otomatis membuat alamat utama + riwayat password.
- OTP 3 menit sekali pakai, disimpan sebagai hash (mode dev kode `123456`);
  reset password menolak password yang pernah dipakai dan mengakhiri sesi lama.
- Checkout memvalidasi T&C, alamat, kurir, stok item/varian/opsi, lalu membuat
  pesanan + item (snapshot nama/harga/varian) + pembayaran QRIS 15 menit.
- `POST /pembayaran/{kode}/simulasi-lunas`: pembayaran `Berhasil`, pesanan
  `Diproses`, potong stok item/varian/opsi + mutasi `Penjualan`.
- Pembatalan otomatis setelah 15 menit dan selesai otomatis 7 hari setelah resi
  (dipicu saat endpoint terkait dibuka).
- Admin: CRUD produk, barang masuk/keluar (stok + mutasi + `dicatatOleh`),
  CRUD paket, dashboard, laporan mutasi (dengan `sisa_stok`), laporan omset 6
  bulan (dari pembayaran `Berhasil`, tanpa ongkos kirim).
- Stok paket disinkronkan dari komponen: `MIN(FLOOR(stok komponen / qty))`.

## Kinerja (penting)

- Backend memakai **pool koneksi** (`pg8000`), jadi tidak melakukan handshake
  TLS+auth (±2–3 detik) ke Supabase di setiap request. Satu koneksi dibuka
  lebih awal saat startup.
- Endpoint publik (`/beranda`, `/produk`, `/produk/{id}`, `/paket`, `/paket/{id}`)
  memakai **cache in-memory 60 detik**. Cache dibuang otomatis ketika produk,
  paket, stok, atau pembayaran berubah, sehingga data tetap segar.
- Project Supabase saat ini berada di region **EU (eu-west-1)**. Dari lokasi
  pengembangan, satu round-trip SQL memakan ±200–500 ms. Akibatnya halaman yang
  datanya belum ada di cache (login, admin, pesanan/alamat) masih bisa 1–4 detik.
  Solusi paling efektif: buat project Supabase baru di region **Singapore**,
  jalankan ulang berkas SQL (skema awal → patch 1 → patch 2 → patch 3 → seed),
  lalu ganti `DATABASE_URL` di `BackEnd/.env` dengan connection string project
  baru dan restart backend. Data sekarang masih seed minimal sehingga mudah
  dipindahkan.

## Uji integrasi

```powershell
cd BackEnd
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe tes_integrasi.py
```

Uji memakai satu transaksi yang di-rollback sehingga data demo tidak berubah
(sequence tetap bertambah—perilaku normal PostgreSQL).

## Belum diimplementasikan / batasan

- **Keranjang UI masih localStorage**; backend baru menyediakan `GET /api/keranjang`,
  belum ada endpoint tulis keranjang dan `CartContext` belum dipindah ke API.
- **Halaman/endpoint admin kelola pesanan & input resi** belum ada (menu admin
  di frontend baru 5 menu; use case UC-12 belum punya layar).
- Upload foto & ekspor `.xlsx` belum (frontend juga belum mengirim/memanggil).
- QRIS masih simulasi; email OTP belum tersambung; ongkir masih zona statis
  (`28111`: J&T 10.000/JNE 12.000; lainnya 12.000/14.000).
- `DB_SSL_VERIFY=0` dan `COOKIE_SECURE=0` hanya untuk dev.
