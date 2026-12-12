# Tisman Bako — Frontend

Antarmuka storefront (pembeli) dan dashboard (admin) untuk sistem informasi **Tisman Bako**.

**Stack:** React 19 · Vite 8 · TypeScript 7 · Tailwind CSS 4 · react-router-dom 7 · Framer Motion (`motion`) · Lenis + GSAP ScrollTrigger · Fontsource (Inter + Plus Jakarta Sans)

> Backend (FastAPI) dan database dikerjakan terpisah. Frontend berjalan penuh dengan **API mock** yang mengikuti kontrak `Pembagian-Kerja-FE-BE-DB.md` §3.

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

- **Beranda** — hero, 5 kartu kategori, Pilihan Minggu Ini, Rekomendasi Paket, scroll reveal GSAP
- **Katalog** — pencarian, filter kategori, urutan, paginasi 6 per halaman (semua tersimpan di URL)
- **Detail produk** — pemilihan berat & rasa, stepper jumlah dibatasi stok, tombol nonaktif saat habis
- **Auth** — masuk, daftar (validasi 21+, email, password, no HP), lupa password 3 langkah
- **Guard peran** — guest / pembeli / admin; admin tidak bisa berbelanja, guest diarahkan ke login
- **Halaman placeholder** untuk keranjang, checkout/QRIS, pesanan, profil, dan admin — bertanda "Segera hadir", tanpa rute mati
- **Lazy loading** — halaman admin & checkout dimuat terpisah dari bundle awal
- **Reduced motion** — Lenis, GSAP, dan View Transition berhenti saat OS meminta kurangi gerak

## Yang sengaja belum (fase berikutnya)

| Bagian | Fase |
|---|---|
| Keranjang penuh (CRUD + stepper) | 3 |
| Checkout, ongkir zona, QRIS + hitung mundur | 4 |
| Pesanan pembeli & konfirmasi terima | 5 |
| Admin inventaris, barang keluar, tambah produk | 6 |
| Admin pesanan + input resi, laporan `.xlsx` | 7 |

---

## Struktur

```
src/
├─ components/
│  ├─ layout/     Logo · Header · Footer · Layout (skip link, Suspense)
│  ├─ product/    ProductCard · CategoryCard · ProductImage (fallback foto)
│  ├─ ui/         Button · Input · Badge · Chip · Card · Skeleton · State · Toast · QtyStepper
│  └─ RouteGuard.tsx
├─ context/       AuthContext · CartContext
├─ hooks/         useAsync · useReducedMotion · useSmoothScroll
├─ lib/           api · format · cn · konstanta · viewTransition
├─ mocks/         seed (§10.3) · handlers (router tiruan)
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
| Logo penuh | `public/brand/logo.svg` | SVG |
| Logo ringkas / favicon | `public/brand/logo-mark.svg`, `favicon.svg` | SVG 32×32 |
| Foto produk | `public/img/produk/<slug>.webp` | 600×600, ≤ 120 KB |
| Gambar pengganti | `public/img/placeholder-produk.svg` | — |

`ProductImage` otomatis memakai placeholder bila berkas tidak ditemukan. Path dari backend (`/uploads/...`) otomatis diberi prefiks `VITE_API_URL`.

> TODO D10: harga varian (100 g / 150 g) masih asumsi di `src/mocks/seed.ts` dan perlu diputuskan bersama dosen/tim.

---

## Verifikasi yang sudah dilakukan

| Uji | Hasil |
|---|---|
| `npm run build` | lolos, 0 error TypeScript |
| Bundle awal | ±150 KB gzip (< 200 KB), GSAP/Lenis/admin/checkout jadi chunk terpisah |
| Render beranda, katalog, detail, masuk, daftar, lupa, 404 | terverifikasi (headless Edge) |
| Guest membuka `/admin` | dialihkan ke `/masuk` |
| Lebar 375 px | `scrollWidth == innerWidth == 375` (tanpa overflow horizontal) |
| Aset belum ada | fallback SVG tampil, tidak ada ikon rusak |

Tangkapan layar uji ada di `.screenshots/` (di-ignore git).
