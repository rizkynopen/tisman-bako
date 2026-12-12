# Tisman Bako — Frontend

Antarmuka storefront (pembeli) dan dashboard (admin) untuk sistem informasi **Tisman Bako**.

**Stack:** React 19 · Vite 8 · TypeScript 7 · Tailwind CSS 4 · react-router-dom 7 · Framer Motion (`motion`) · Lenis + GSAP ScrollTrigger · Fontsource (Inter + Plus Jakarta Sans)

> Backend (FastAPI) dan database dikerjakan terpisah. Frontend berjalan penuh dengan **API mock** yang mengikuti kontrak `Pembagian-Kerja-FE-BE-DB.md` §3.

**Referensi visual:** `Tisman_Bako_Semua_Screen_JPG.zip` (36 layar prototype). Warna, tipografi, kartu, dan tata letak mengikuti berkas itu — bukan draft `DESIGN-SYSTEM.md` yang lebih awal.

---

## Menjalankan

```bash
cd FrontEnd
npm install
npm run dev          # http://localhost:5173
```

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

| Variabel | Nilai | Efek |
|---|---|---|
| `VITE_USE_MOCK` | `true` (default) | Memakai fixture di `src/mocks/` |
| `VITE_USE_MOCK` | `false` | Memanggil backend asli |
| `VITE_API_URL` | mis. `http://127.0.0.1:8000` | Base URL backend saat mock dimatikan |
| `VITE_MOCK_FAIL` | mis. `beranda` | Memaksa endpoint itu gagal, untuk menguji state error |

Contoh menguji state error:

```powershell
$env:VITE_MOCK_FAIL = "produk"; npm run dev
```

### Akun demo

| Peran | Kredensial |
|---|---|
| Pembeli | `budi@gmail.com` / `Pembeli123` |
| Administrator | `admin` / `Admin123` |
| Kode OTP (lupa password) | `123456` |

---

## Yang sudah jalan

- **Beranda** — hero dua warna, 5 kartu kategori, "Pilihan Minggu Ini", "Rekomendasi Paket", "Koleksi Papir & Filter", "Informasi Toko", footer 4 kolom + penanda DEMO
- **Katalog** — pencarian di header & halaman, filter kategori, saring harga, urutan, "Muat Lebih Banyak" (8 dari 22 produk)
- **Detail produk** — galeri + thumbnail, chip berat & rasa, komponen pelengkap opsional, stepper jumlah, "Beli Sekarang" / "+ Keranjang", "Produk Terkait"
- **Auth** — masuk, daftar (validasi 21+), lupa password 3 langkah dengan indikator tahap; kartu terpusat + emblem
- **Guard peran** — guest / pembeli / admin; admin tidak bisa berbelanja, guest diarahkan ke login
- **Halaman placeholder** untuk keranjang, checkout/QRIS, pesanan, profil, dan admin — bertanda "Segera hadir", tanpa rute mati
- **Lazy loading** — halaman admin & checkout dimuat terpisah dari bundle awal
- **Reduced motion** — Lenis, GSAP, dan animasi dimatikan saat OS meminta kurangi gerak

## Yang sengaja belum (fase berikutnya)

Layar-layarnya sudah ada di zip prototype dan akan dibangun dengan gaya yang sekarang:

| Bagian | Fase |
|---|---|
| Keranjang kosong / isi, checkout, QRIS | 3–4 |
| Pesanan pembeli, detail pesanan, profil, alamat | 5 |
| Admin dashboard, inventaris, paket, barang keluar/kembali, laporan | 6–7 |

---

## Struktur

```
src/
├─ components/
│  ├─ layout/     Logo (emblem + wordmark) · Header · Footer · AuthCard · Layout
│  ├─ product/    ProductCard · CategoryCard · Carousel · ProductImage
│  ├─ ui/         Button · Input · Badge · Card · State · Toast · QtyStepper
│  └─ RouteGuard.tsx
├─ context/       AuthContext · CartContext
├─ hooks/         useAsync · useReducedMotion · useSmoothScroll · useTambahKeranjang
├─ lib/           api · format · cn · konstanta · viewTransition
├─ mocks/         seed (22 produk) · handlers (router tiruan)
├─ pages/         beranda · katalog · produk · auth · admin · checkout · PlaceholderPage
├─ styles/        index.css (token @theme)
└─ types/         api · models
```

**Aturan:** halaman hanya merangkai; pengambilan data lewat `hooks/useAsync` + `lib/api.ts`; tidak ada `fetch` di dalam komponen.

---

## Aset gambar

Ganti aset tanpa menyentuh komponen — cukup timpa berkasnya:

| Aset | Lokasi | Ukuran |
|---|---|---|
| Emblem (logo bulat) | `public/brand/emblem.svg` | SVG persegi |
| Logo penuh / favicon | `public/brand/logo.svg`, `favicon.svg` | SVG |
| Ilustrasi kategori | `public/img/kategori/*.svg` | SVG 200×200 |
| Foto produk | `public/img/produk/<slug>.webp` | 600×600, ≤ 120 KB |

`ProductImage` otomatis memakai ilustrasi kategori bila berkas produk tidak ditemukan. Path dari backend (`/uploads/...`) otomatis diberi prefiks `VITE_API_URL`.

> TODO D11: data seed mengikuti prototype (22 produk: Tembakau 6 · Papir 4 · Filter 3 · Aksesori 3 · Paket 6). Bila dosen meminta data skenario sidang, tukar di `src/mocks/seed.ts` saja.

---

## Verifikasi yang sudah dilakukan

| Uji | Hasil |
|---|---|
| `npm run build` | lolos, 0 error TypeScript |
| Bundle awal | ±153 KB gzip (< 200 KB), GSAP/Lenis/admin/checkout jadi chunk terpisah |
| Render beranda, katalog, detail, masuk, lupa, 404 | terverifikasi (headless Edge) |
| Lebar 375 px | `scrollWidth 365 < innerWidth 375` (tanpa overflow halaman) |
| Reduced motion | seluruh konten tampil penuh tanpa animasi |
| Guest membuka `/admin` | dialihkan ke `/masuk` |

Tangkapan layar uji ada di `.screenshots/` (di-ignore git).
