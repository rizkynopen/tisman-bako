# Tisman Bako — Frontend

Antarmuka storefront (pembeli) dan dashboard (admin) untuk sistem informasi **Tisman Bako**.

**Stack:** React 19 · Vite 8 · TypeScript 7 · Tailwind CSS 4 · react-router-dom 7 · Framer Motion (`motion`) · Lenis + GSAP ScrollTrigger · Fontsource (Inter + Plus Jakarta Sans)

> Frontend terhubung ke backend FastAPI lewat proxy `/api` (Vite) dan database PostgreSQL/Supabase.

**Referensi visual:** `Tisman_Bako_Semua_Screen_JPG.zip` (36 layar). Warna, ukuran, jarak, dan teks mengikuti berkas itu — diukur dengan `tools/ukur.py`, bukan diperkirakan.

---

## Menjalankan

```bash
cd FrontEnd
npm install
npm run dev          # http://localhost:5173
```

Jalankan backend FastAPI di port 8000 terlebih dahulu (lihat `../BackEnd/README.md`);
Vite mem-proxy `/api` ke backend tersebut.

Perintah lain:

```bash
npm run build        # tsc -b && vite build
npm run preview      # menyajikan hasil build (port 4173)
npm run lint         # oxlint
```

Syarat: Node ≥ 20.19 (di mesin pengembangan: Node 24, npm 11).

### Cache npm

Di mesin ini cache npm diarahkan ke dalam proyek agar tidak menulis ke folder pengguna:

```powershell
$env:npm_config_cache = "D:\Programmer\Visual Studio Code\semester 5\PROJECT RPLBO\.npm-cache"
```

Folder `.npm-cache/` sudah masuk `.gitignore`.

---

## Mode data

Frontend selalu memanggil backend FastAPI lewat jalur relatif `/api` (di-proxy
Vite). Tidak ada data mock di frontend.

Opsional: isi `VITE_API_URL` di `.env.local` bila backend tidak di-proxy.
Contoh tersedia di `.env.example`.

### Akun awal (seed database)

| Peran | Kredensial |
|---|---|
| Pembeli | `budi@gmail.com` / `Pembeli123` |
| Administrator | `admin` / `Admin123` |

Kode OTP lupa password dicetak ke log backend selama pengiriman email belum
terhubung.

---

## Layar yang sudah dibangun (36/36)

**Storefront**
- Beranda: hero dua warna, 5 kategori, carousel "Pilihan Minggu Ini" & "Koleksi Papir & Filter", Rekomendasi Paket, Informasi Toko
- Katalog: pencarian header & halaman, filter kategori, saring harga, urutan, "Muat Lebih Banyak"
- Detail produk: galeri + thumbnail, chip berat & rasa, komponen pelengkap, stepper, "Beli Sekarang" (alur `/beli-sekarang` tanpa menyentuh keranjang) / "+ Keranjang", Produk Terkait
- Detail paket `/paket/:id`: isi paket, deskripsi, Produk Terkait
- Auth: masuk, daftar (validasi 21+), lupa password 3 langkah dengan OTP 6 kotak + hitung mundur 3 menit + kirim ulang
- Keranjang: kosong & isi, stepper, Hapus, panel Ringkasan
- Checkout: 4 tahap, alamat + badge utama, kurir J&T/JNE, QRIS, T&C, ringkasan
- Alamat & registrasi: pemilih wilayah mencari kota/kecamatan/kode pos nyata (data lokal Indonesia), bukan input kode pos bebas
- QRIS: gambar QR dari Midtrans (bila dikonfigurasi), nominal, hitung mundur 15 menit, tombol "Saya sudah membayar"
- Pesanan: riwayat + filter status, detail dengan timeline pengiriman, modal konfirmasi terima
- Akun: profil, alamat (tambah/ubah/hapus lewat modal)

**Admin** (shell sendiri: header ringkas + sidebar)
- Dashboard: 5 KPI, grafik penjualan 7 hari, stok per kategori, stok kritis, pesanan terbaru, aktivitas
- Kelola Pesanan: daftar seluruh pesanan, filter status, cari kode/pembeli, input resi (Diproses → Dalam Pengiriman), batalkan pesanan belum dibayar
- Inventaris: tabel produk + filter, aksi Detail/Edit/Restock/Hapus, modal tambah/edit produk (validasi foto 2 MB), modal barang masuk, histori barang masuk
- Paket/Bundling: tabel paket (harga normal, harga paket, hemat, stok, beranda), modal buat/edit paket dengan pemilih isi
- Barang Keluar Non-Penjualan: KPI, filter tanggal & produk, tabel, modal pencatatan
- Laporan: 4 tab (mutasi, barang masuk, penjualan, barang keluar) dengan filter dan ekspor Excel (`.xlsx`)
- Profil Administrator: nama tampilan + aktivitas terakhir

## Rute

| Rute | Akses | Halaman |
|---|---|---|
| `/` · `/katalog` · `/produk/:id` · `/paket/:id` | publik | beranda, katalog, detail produk, detail paket |
| `/masuk` · `/daftar` · `/lupa` · `/lupa/otp` · `/lupa/password` | guest | auth 3 alur (alias `/lupa-password`) |
| `/keranjang` · `/checkout` · `/beli-sekarang` · `/bayar/:kode` | pembeli | keranjang, checkout, beli sekarang, QRIS |
| `/pesanan` · `/pesanan/:kode` | pembeli | riwayat & detail pesanan |
| `/profil` · `/alamat` (alias `/akun`) | pembeli | akun |
| `/admin` · `/admin/pesanan` · `/admin/inventaris` · `/admin/paket` · `/admin/barang-keluar` · `/admin/laporan` · `/admin/profil` | admin | dashboard & modul admin |
| `*` | — | 404 |

## Aturan bisnis yang berjalan

- Guest diarahkan ke login saat berbelanja; admin ditolak (R22)
- Qty ditahan di stok (R14/D8); produk habis tidak bisa ditambah (R13)
- Checkout wajib centang T&C (R15); ongkir via RajaOngkir (fallback tabel zona A/B D9)
- Status pesanan hanya maju; `/terima` menolak bila belum dikirim (R10/R11)
- Hapus alamat utama tunggal ditolak (R12)
- Barang masuk qty ≤ 0 / pemasok kosong ditolak; barang keluar > stok atau alasan kosong ditolak (R17/R18)
- Foto produk JPG/PNG ≤ 2 MB (R21)

---

## Struktur

```
src/
├─ components/
│  ├─ admin/      Modals (produk, barang masuk, buat paket)
│  ├─ layout/     Logo · Header · Footer · Layout · AdminLayout · AuthCard · AkunTabs
│  ├─ product/    ProductCard · CategoryCard · Carousel · ProductImage
│  ├─ ui/         Button · Input · Badge · Card · State · Toast · QtyStepper · Steps · Modal
│  └─ RouteGuard.tsx
├─ context/       AuthContext · CartContext
├─ hooks/         useAsync · useReducedMotion · useSmoothScroll · useTambahKeranjang · useCountdown
├─ lib/           api · format · cn · konstanta · viewTransition
├─ pages/         beranda · katalog · produk · auth · keranjang · checkout · pesanan · akun · admin
├─ styles/        index.css (token @theme)
└─ types/         api · models
```

**Aturan:** halaman hanya merangkai; pengambilan data lewat `hooks/useAsync` + `lib/api.ts`; tidak ada `fetch` di dalam komponen.

---

## Alat bantu

| Berkas | Fungsi |
|---|---|
| `tools/ukur.py` | Mengukur warna & batas elemen dari JPG prototype (`probe`, `baris`, `kolom`) |

---

## Aset gambar

| Aset | Lokasi | Ukuran |
|---|---|---|
| Emblem (logo bulat) | `public/brand/emblem.svg` | SVG persegi |
| Logo penuh / favicon | `public/brand/logo.svg`, `favicon.svg` | SVG |
| Ilustrasi kategori | `public/img/kategori/*.svg` | SVG 200×200 |
| Foto produk | `public/img/produk/<slug>.webp` | 600×600, ≤ 120 KB |

`ProductImage` otomatis memakai ilustrasi kategori bila berkas produk tidak ditemukan. Foto hasil upload tersimpan di Supabase Storage (URL absolut) atau `/api/uploads/...` saat mode pengembangan.

> Data produk, paket, varian, dan akun awal dikelola lewat `Database/seed-data.sql`.

---

## Verifikasi

| Uji | Hasil |
|---|---|
| `npm run build` | lolos, 0 error TypeScript |
| Bundle awal | **161 KB gzip** (< 200 KB); halaman admin, checkout, dan GSAP jadi chunk terpisah |
| Render 20+ rute | terverifikasi lewat headless Edge (DOM & tangkapan layar) |
| Lebar 375 px | `scrollWidth < innerWidth` (tanpa overflow halaman) |
| Reduced motion | seluruh konten tampil penuh tanpa animasi |
| Guard peran | guest → login, admin → tidak bisa berbelanja, pembeli → tidak bisa buka admin |

Tangkapan layar uji ada di `.screenshots/` (di-ignore git).
