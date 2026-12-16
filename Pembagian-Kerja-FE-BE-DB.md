# Pembagian Kerja FE · BE · DB — Tisman Bako

**Untuk:** pengembang Frontend + Backend (kamu)
**Pasangan dokumen:** `Spesifikasi-Teknis-Final.md` (rujukan lengkap)
**Disusun:** 12 Desember 2026

---

## 1. Batas tanggung jawab

| Lapisan | Pengerja | Isi |
|---------|----------|-----|
| **Frontend** | **Kamu** | Semua halaman, form, validasi sisi klien, state UI, navigasi, tampilan status, pesan error |
| **Backend** | **Kamu** | Semua logika bisnis, validasi sisi server, aturan R1–R26, sesi, OTP, perhitungan harga/ongkir, status pesanan, ekspor .xlsx |
| **Database** | **Temanmu** | Membuat tabel, relasi, index, query, migrasi, backup, data seed |

**Konsekuensi penting:** kamu **tidak menulis DDL/`CREATE TABLE`**. Yang kamu tulis adalah **kode yang memanggil database** — dan itu butuh **kontrak** dengan temanmu: nama tabel, nama kolom, tipe data, dan siapa yang mengisi nilainya.

> Anggap database sebagai **kotak hitam**. Kamu hanya boleh menyentuhnya lewat query yang sudah disepakati (§5 dokumen ini).

---

## 2. Yang kamu butuhkan dari temanmu (minta di awal)

Jangan mulai backend sebelum ini ada, walau hanya berupa chat/lisan:

1. **Nama database & kredensial koneksi** (host, port, user, password)
2. **Engine**: MySQL / MariaDB / PostgreSQL — ini memengaruhi sintaks query
3. **Konfirmasi nama tabel & kolom** — pakai §4 dokumen ini sebagai usulan
4. **Kesepakatan siapa yang menghitung** angka turunan:
   - `subtotal`, `total`, `ongkir` → **backend** (kamu), jangan disimpan sebagai hasil hitung DB
   - `stok` → **database** menyimpan, **backend** yang mengubah lewat query
5. **Siapa yang membuat data seed** (produk, akun, pesanan contoh)
6. **Cara akses** saat temanmu kerja paralel — apakah kamu boleh buat tabel sendiri di lokal?

❓ **Perlu diputuskan berdua:** kalau temanmu belum siap, kamu bisa **mock dulu** dengan array/JSON statis (seperti implementasi HTML sekarang), lalu tukar ke query asli di akhir. Ini pola yang paling aman agar kamu tidak terblokir.

---

## 3. Kontrak API (yang kamu bangun sendiri)

Frontend memanggil backend lewat REST. Backend memanggil database. Kontrak ini **milikmu**, bukan temanmu — tapi temanmu perlu tahu **data apa yang harus tersedia**.

### 3.1 Konvensi

| Hal | Ketentuan |
|-----|-----------|
| Base URL | `/api` |
| Format | JSON (`Content-Type: application/json`) |
| Auth | Session cookie `sid` (disarankan) — atau `Authorization: Bearer <token>` |
| Sukses | HTTP 200 + `{ "ok": true, "data": ... }` |
| Gagal | HTTP 400/401/403/404/409/422 + `{ "ok": false, "message": "<teks>" }` |
| Uang | **integer rupiah** (45000, bukan "45.000" atau 45000.00) |
| Tanggal | ISO 8601 `2026-11-12T10:00:00+07:00` |
| Pagination | `?page=1&per=6` → `{ ok, data: [...], meta: { page, per, total } }` |

### 3.2 Endpoint — Auth

| Method | Path | Akses | Request | Response |
|--------|------|-------|---------|----------|
| POST | `/api/auth/register` | guest | `{nama, email, no_hp, password, alamat_lengkap, setuju_usia_21}` | `{ok, message}` → arahkan ke login |
| POST | `/api/auth/login` | guest | `{identitas, password}` | `{ok, data:{user_id, nama, role}}` |
| POST | `/api/auth/logout` | semua | — | `{ok}` |
| GET | `/api/auth/me` | login | — | `{ok, data:{user_id, nama, email, role, alamat_utama}}` |
| POST | `/api/auth/otp/request` | guest | `{email}` | `{ok, message}` |
| POST | `/api/auth/otp/verify` | guest | `{email, kode}` | `{ok, data:{reset_token}}` |
| POST | `/api/auth/password/reset` | guest | `{reset_token, password_baru, konfirmasi}` | `{ok, message}` |

**Validasi backend (wajib, jangan hanya di FE):**

| Field | Aturan | Pesan error (harus persis) |
|-------|--------|---------------------------|
| checkbox usia | wajib true | `Anda harus berusia 21 tahun ke atas untuk mendaftar.` |
| email | format valid + unik | `Format email tidak valid` / `Data tidak lengkap atau email sudah terdaftar.` |
| password | ≥ 8 karakter | `Password minimal 8 karakter` |
| no_hp | `^(\+62\|0)8\d{8,11}$` | `Nomor HP tidak valid` |
| login | kredensial salah | `Email/Username atau Password tidak sesuai` |
| OTP | salah / > 3 menit | `Kode OTP salah atau telah kadaluarsa` |
| password baru | harus beda dari lama | `Password baru wajib berbeda dengan password sebelumnya.` |

### 3.3 Endpoint — Katalog & beranda

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| GET | `/api/beranda` | publik | hero, 5 kategori, pilihan minggu ini, rekomendasi paket |
| GET | `/api/produk` | publik | `?q=&kategori=&harga_min=&harga_max=&sort=new\|low\|high&page=&per=6` |
| GET | `/api/produk/:id` | publik | detail + varian + stok |

**Response produk (dipakai FE):**

```json
{
  "ok": true,
  "data": {
    "id": 1,
    "nama": "Tembakau Linting Klasik Nusantara",
    "kategori": "Tembakau",
    "deskripsi": "...",
    "harga": 35000,
    "stok": 50,
    "status_stok": "tersedia",
    "foto": "/uploads/produk/1.jpg",
    "varian": [
      { "id": 11, "berat": "100g", "rasa": "Original", "harga": 35000, "stok": 30 }
    ]
  }
}
```

`status_stok`: `tersedia` (>5) · `menipis` (1–5) · `habis` (0) — dihitung backend, bukan FE.

### 3.4 Endpoint — Keranjang

| Method | Path | Akses | Request |
|--------|------|-------|---------|
| GET | `/api/keranjang` | pembeli | — |
| POST | `/api/keranjang/item` | pembeli | `{produk_id, varian_id, qty}` |
| PATCH | `/api/keranjang/item/:id` | pembeli | `{qty}` |
| DELETE | `/api/keranjang/item/:id` | pembeli | — |

**Aturan backend:**
- `qty` maksimum = **stok** (bukan 20) → kalau lebih, **tahan di stok**, jangan error
- Guest → HTTP **401** `{ok:false, message:"Silakan login sebagai Pembeli untuk berbelanja."}`; FE yang mengarahkan ke login
- Response selalu sertakan `subtotal` dan `total_item` untuk badge header

### 3.5 Endpoint — Checkout & pembayaran

| Method | Path | Akses | Request |
|--------|------|-------|---------|
| POST | `/api/checkout/ringkasan` | pembeli | `{items:[...], kurir}` → subtotal, ongkir, total |
| POST | `/api/checkout/pesanan` | pembeli | `{items, alamat_id, kurir, setuju_tnc}` |
| GET | `/api/pembayaran/:kode` | pembeli | instruksi QRIS + sisa waktu |
| POST | `/api/pembayaran/:kode/konfirmasi` | pembeli | konfirmasi pembayaran |

**Perhitungan ongkir — backend, satu tempat:**

```
zona A (kode_pos = "28111"):  J&T 10.000 · JNE 12.000
zona B (kode pos lain):       J&T 12.000 · JNE 14.000
```

**Validasi checkout (urutan):**

1. `setuju_tnc` false → **422** `Centang syarat & ketentuan untuk melanjutkan.`
2. alamat tidak lengkap → **422** `Alamat pengiriman belum lengkap.`
3. stok akhir kurang → **409** `Stok {nama produk} tidak mencukupi (tersisa {n}).`
4. lolos → buat pesanan `Menunggu Pembayaran`, `batas_bayar_at = now + 15 menit`, **kosongkan keranjang** (hanya jika sumbernya keranjang)

### 3.6 Endpoint — Pesanan pembeli

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| GET | `/api/pesanan` | pembeli | `?status=` filter |
| GET | `/api/pesanan/:kode` | pembeli | detail + item + timeline |
| POST | `/api/pesanan/:kode/terima` | pembeli | status → `Selesai` |

### 3.7 Endpoint — Profil & alamat

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| PATCH | `/api/profil` | pembeli | `{nama, no_hp}` |
| POST | `/api/alamat` | pembeli | `{nama_penerima, no_hp, alamat_lengkap, kota, kode_pos, jadikan_utama}` |
| PATCH | `/api/alamat/:id` | pembeli | sama seperti POST |
| DELETE | `/api/alamat/:id` | pembeli | **409** jika alamat utama tunggal: `Alamat utama tidak dapat dihapus tanpa alamat pengganti.` |

### 3.8 Endpoint — Admin

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| GET | `/api/admin/dashboard` | admin | KPI + chart + stok menipis + pesanan terbaru |
| GET | `/api/admin/produk` | admin | `?q=&kategori=&status_stok=&page=` |
| POST | `/api/admin/produk` | admin | multipart (foto) |
| PATCH | `/api/admin/produk/:id` | admin | edit master |
| DELETE | `/api/admin/produk/:id` | admin | hapus |
| POST | `/api/admin/barang-masuk` | admin | `{produk_id, qty, tanggal, pemasok}` |
| POST | `/api/admin/barang-keluar` | admin | `{produk_id, qty, tanggal, alasan}` |
| GET | `/api/admin/pesanan` | admin | `?status=&q=` |
| PATCH | `/api/admin/pesanan/:kode` | admin | `{status, nomor_resi}` |
| GET | `/api/admin/laporan` | admin | `?jenis=&dari=&sampai=&kategori=` |
| GET | `/api/admin/laporan/ekspor.xlsx` | admin | unduh file |

**Validasi admin (pesan harus persis):**

| Kasus | Pesan |
|-------|-------|
| qty barang masuk ≤ 0 / kolom wajib kosong | `Jumlah kuantitas barang masuk harus lebih dari 0 dan data wajib diisi` |
| qty keluar > stok / alasan kosong | `Jumlah pengeluaran melebihi stok yang tersedia atau alasan belum diisi` |
| status → Dalam Pengiriman tanpa resi | `Nomor resi pengiriman wajib diisi` |
| pesanan belum lunas | `Pesanan belum dibayar lunas.` |
| data laporan kosong | `Data laporan tidak ditemukan untuk periode ini` |
| tanggal awal > akhir | `Rentang tanggal tidak valid. Tanggal awal tidak boleh melebihi tanggal akhir.` |
| ekspor saat data kosong | `Ekspor dibatalkan: tidak ada data pada periode ini.` |
| foto bukan JPG/PNG atau > 2 MB | `Foto harus berformat JPG/PNG maksimal 2 MB.` |

### 3.9 Guard peran — satu middleware

```
/api/admin/*   → hanya role "admin"      (selain itu 403)
/api/keranjang, /api/checkout, /api/pesanan,
/api/profil, /api/alamat → hanya role "pembeli" (selain itu 403)
role "admin" mengakses halaman pembeli → 403
```

> Backend **wajib** menolak, jangan hanya menyembunyikan menu di frontend. Ini sering jadi temuan penguji.

---

## 4. Yang perlu kamu minta ke temanmu — daftar tabel

Kirim tabel ini ke temanmu sebagai **usulan**, bukan perintah. Kolom "Dipakai untuk" membantu dia memahami konteksnya.

| Tabel | Kolom minimal | Dipakai untuk |
|-------|---------------|---------------|
| `users` | id, nama, email (unik), no_hp, password_hash, role, usia_terverifikasi | login, registrasi, profil |
| `sessions` | id, user_id, mulai_at, kedaluwarsa_at, aktif | sesi 60 menit |
| `otps` | id, user_id, kode, dibuat_at, kedaluwarsa_at, sudah_dipakai | lupa password |
| `alamat` | id, user_id, label, alamat_lengkap, kota, kode_pos, is_utama | checkout, profil |
| `produk` | id, nama, kategori, deskripsi, harga_satuan, stok, status, foto_path | katalog, inventaris |
| `produk_varian` | id, produk_id, berat, rasa, harga, stok | varian produk |
| `paket` | id, nama, harga_paket, aktif | rekomendasi paket |
| `paket_item` | id, paket_id, produk_id, qty | isi paket |
| `keranjang` | id, user_id | keranjang |
| `keranjang_item` | id, keranjang_id, produk_id, varian_id, qty | item keranjang |
| `pesanan` | id, kode, user_id, alamat_id, kurir, ongkir, subtotal, total, status, batas_bayar_at, nomor_resi, tanggal_resi | checkout, riwayat, admin pesanan |
| `pesanan_item` | id, pesanan_id, produk_id, nama_snapshot, harga_snapshot, qty | rincian pesanan |
| `pembayaran` | id, pesanan_id, metode, kode_qris, nominal, status, batas_waktu_at, dibayar_at | QRIS |
| `mutasi_stok` | id, produk_id, jenis, jumlah, tanggal, keterangan, pemasok | laporan, barang masuk/keluar |
| `barang_non_penjualan` | id, produk_id, nama_barang, jumlah, kondisi, alasan, tanggal | barang keluar |

**Pertanyaan konkret untuk temanmu:**

1. Apakah `produk_varian` dibuat, atau varian disimpan sebagai JSON di `produk`? (menentukan cara query)
2. Apakah `stok` di `produk` dan `produk_varian` dijaga konsisten lewat trigger, atau backend yang jaga?
3. Status pesanan pakai `ENUM` atau tabel referensi? (menentukan validasi)
4. Apakah temanmu menyediakan **view** untuk laporan (mis. `v_mutasi_gabungan`), atau backend yang join sendiri?
5. Untuk ekspor `.xlsx`: kamu yang generate file, atau temanmu menyediakan stored procedure?

**Soal `pesanan.kode`:** format `TRX-<tahun><urut>` mis. `TRX-2026001`. Harus **unik**. Tanya apakah DB yang generate (auto increment) atau backend yang hitung.

---

## 5. Query yang kamu butuhkan (contoh)

Supaya temanmu tahu pola akses yang harus cepat, bukan cuma struktur tabel:

```
-- katalog dengan filter
SELECT ... FROM produk WHERE status='aktif' AND stok>0
  AND (nama LIKE ?) AND kategori=? ORDER BY id DESC LIMIT 6 OFFSET 0;

-- subtotal keranjang
SELECT ki.qty, COALESCE(pv.harga, p.harga_satuan) AS harga
FROM keranjang_item ki JOIN produk p ON p.id=ki.produk_id
LEFT JOIN produk_varian pv ON pv.id=ki.varian_id WHERE ki.keranjang_id=?;

-- laporan mutasi gabungan per periode
SELECT tanggal, produk_id, jenis, jumlah, keterangan FROM mutasi_stok
WHERE tanggal BETWEEN ? AND ? ORDER BY tanggal DESC;
```

Kalau salah satu query ini terasa lambat, itu urusan temanmu (index) — tapi **kamu yang tahu polanya**.

---

## 6. Rencana kerja — versi kamu

Fase 0–7 di `Spesifikasi-Teknis-Final.md` masih berlaku, hanya dibagi dua jalur:

| Fase | Frontend (kamu) | Backend (kamu) | Butuh DB? |
|------|-----------------|----------------|-----------|
| 0 | Layout, navigasi, token warna | Router + guard peran + koneksi DB | ✅ koneksi |
| 1 | Form daftar/login/lupa + validasi | Validasi server, hash, sesi, OTP | ✅ users, sessions, otps |
| 2 | Beranda, katalog, detail | Query katalog + filter + status stok | ✅ produk, varian |
| 3 | Keranjang, stepper qty | CRUD keranjang + batas stok | ✅ keranjang |
| 4 | Checkout, QRIS, countdown | Hitung total, buat pesanan, auto-cancel | ✅ pesanan, pembayaran |
| 5 | Riwayat & detail pesanan | Riwayat, konfirmasi terima, auto-selesai | ✅ pesanan |
| 6 | Admin inventaris & barang keluar | CRUD + mutasi stok + upload foto | ✅ produk, mutasi |
| 7 | Admin pesanan & laporan | Input resi + ekspor .xlsx | ✅ pesanan, mutasi |

**Strategi anti-terblokir:** setiap fase, backend boleh mulai dengan **data mock di kode** (array), lalu ganti ke query asli begitu tabel dari temanmu siap. Kontrak API di §3 tidak berubah — hanya isi fungsinya.

---

## 7. Checklist integrasi FE ↔ BE

Sebelum bilang "selesai", pastikan:

- [ ] Semua pesan error di UI **sama persis** dengan teks di §3 (jangan diubah frontend)
- [ ] FE tidak melakukan validasi yang **hanya** ada di FE (usia 21+, T&C, stok) — backend juga menolak
- [ ] Role admin benar-benar ditolak di endpoint pembeli (uji dengan Postman/curl)
- [ ] Harga, ongkir, total **dihitung backend**; FE hanya menampilkan
- [ ] Badge keranjang diambil dari server, bukan hitungan lokal
- [ ] Foto produk: validasi tipe & ukuran **di backend** (2 MB)
- [ ] Ekspor `.xlsx` menghasilkan file **nyata** (cek `%PDF`/`PK` header atau buka filenya)
- [ ] Tidak ada tombol tanpa endpoint; tidak ada endpoint tanpa pemakai

---

## 8. Ringkas

| Pertanyaan | Jawaban |
|-----------|---------|
| Dokumen sebelumnya untuk FE+BE? | Ya, mencakup FE, BE, **dan** skema DB |
| Bagian DB itu tugasmu? | **Bukan** — anggap kontrak, bukan pekerjaan |
| Dokumen ini untuk apa? | Memisahkan tugasmu (FE+BE) dan menyediakan kontrak API + daftar kebutuhan data |
| Mulai dari mana? | Fase 0: router + guard + koneksi; lalu §3.2 auth |
| Kalau DB belum siap? | Mock dulu, kontrak API tetap sama |

---

## 9. Standar wajib dari designer — Revisi 2

Ditambahkan 12 Desember 2026 setelah ada masukan designer.
Token warna, tipografi, contoh CSS, dan aturan motion lengkap: **`DESIGN-SYSTEM.md`**.

### 9.1 Stack resmi

| Lapisan | Teknologi | Pengerja |
|---------|-----------|----------|
| Frontend | React 19 + Vite + **TypeScript** | Kamu |
| Styling | **Tailwind CSS** (token dari `DESIGN-SYSTEM.md`) | Kamu |
| Routing | `react-router-dom` + route-level code splitting | Kamu |
| Animasi | **Framer Motion** (komponen) · **Lenis + GSAP ScrollTrigger** (scroll) · **View Transition API** (route) | Kamu |
| Backend | **FastAPI** + Pydantic v2 + SQLAlchemy 2 | Kamu |
| Auth | JWT Bearer · bcrypt | Kamu |
| Ekspor | `openpyxl` → `.xlsx` nyata | Kamu |
| Database | MySQL/MariaDB | **Temanmu** |

> Semua tambahan designer ada di sisi **frontend** — tidak menambah beban ke tim database.

### 9.2 Tambahan designer → pekerjaan konkret

| # | Permintaan designer | Wujud nyata di kode |
|---|---------------------|---------------------|
| 1 | Motion, CSS animation & transition | Tailwind `transition` + token durasi 120/200/320 ms; Framer Motion untuk modal & stagger list. **Tidak** ada animasi > 400 ms untuk interaksi |
| 2 | Lenis + GSAP ScrollTrigger | Satu hook `useSmoothScroll()` di root; GSAP hanya di beranda (scroll reveal section). Dimuat **lazy**, bukan di bundle awal |
| 3 | Glow, blur, shadow, glassmorphism | Utility `.glass` untuk header sticky, modal, toast. Kartu produk tetap solid (kontras) |
| 4 | Grid, typography, spacing, responsive | `tailwind.config.ts` berisi token; layout memakai grid 1/2/4 kolom; uji 375 px & 1440 px |
| 5 | View Transition API | Helper `withViewTransition()` dipakai di navigasi route; otomatis nonaktif saat reduced motion / browser tidak mendukung |
| 6 | Lazy loading, code splitting, loading state, accessibility, reduced motion | `React.lazy` untuk halaman admin & checkout; skeleton per halaman; skip link; `useReducedMotion()` mematikan Lenis + GSAP + ViewTransition |

### 9.3 Yang **tidak** boleh kamu lakukan (biar tidak ditolak designer)

- ❌ Memakai hex baru di luar token — selalu lewat `tailwind.config.ts`
- ❌ Animasi `top/left/width/height` pada list (pakai `transform`)
- ❌ Parallax pada teks, atau animasi yang menunda aksi pengguna
- ❌ Menghitung harga/ongkir/total di frontend — **selalu dari backend**
- ❌ Mengubah teks pesan error dari spesifikasi (designer & dosen mengacu ke teks itu)
- ❌ Menampilkan spinner kosong tanpa skeleton

### 9.4 Tambahan ke rencana fase (§6)

| Fase | Tambahan pekerjaan |
|------|--------------------|
| **0** | Setup `tailwind.config.ts` dari token · skip link · layout grid · `useSmoothScroll()` · `withViewTransition()` |
| **2** | Beranda: GSAP ScrollTrigger per section · skeleton katalog · lazy image |
| **3** | Keranjang: micro-transition pada stepper qty & badge (≤ 200 ms) |
| **4** | Checkout: modal alamat dengan fokus terjebak · countdown 15 menit tanpa animasi yang mengganggu |
| **6** | Admin: **matikan** motion pada tabel · skeleton tabel |
| **7** | Ekspor `.xlsx`: tombol berubah jadi loading state → selesai |

### 9.5 Checklist tambahan sebelum sidang

- [ ] Aktifkan **"Reduce motion"** di Windows → seluruh halaman tetap terbaca & bisa dioperasikan
- [ ] Uji **375 px**: tidak ada horizontal scroll
- [ ] Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 90
- [ ] Tab-only navigation: semua tombol/form terjangkau, fokus terlihat
- [ ] Bundle awal < 200 KB gzip (cek `vite build` + `vite-bundle-visualizer`)
- [ ] Halaman admin tidak ikut terunduh saat membuka beranda (cek Network tab)
- [ ] Semua halaman data punya 3 state: loading skeleton, empty, error
- [ ] Tidak ada `console.log` yang tersisa di produksi
