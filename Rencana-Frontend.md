# Rencana Kerja Frontend — Hari 1

**Tanggal:** 12 Desember 2026
**Rujukan:** `Spesifikasi-Teknis-Final.md` (§4 rute, §5 data, §7 use case, §9 aturan, §10 seed) · `DESIGN-SYSTEM.md` (token, motion, komponen) · `Pembagian-Kerja-FE-BE-DB.md` (§3 kontrak API)
**Alasan FE dulu:** database belum siap → frontend dibangun **mock-first** dengan kontrak API yang sudah disepakati, sehingga tidak ada pekerjaan yang terbuang saat backend/DB datang.

> Catatan (16 Desember 2026): mode mock frontend dan folder `src/mocks/` sudah
> dihapus; frontend sekarang selalu memakai backend FastAPI. Dokumen ini
> dipertahankan sebagai riwayat rencana kerja.

---

## 0. Kondisi awal (hasil pemeriksaan mesin)

| Hal | Status | Konsekuensi |
|---|---|---|
| Node | v24.14.1 | ✅ cukup untuk Vite 7 |
| npm | 11.11.0 | ✅ dipakai sebagai package manager |
| pnpm | tidak terpasang | pakai npm; `corepack enable pnpm` hanya jika kamu mau |
| git | 2.53.0, **belum ada repo** | `git init` sebelum menulis kode |
| `FrontEnd/` | kosong | mulai dari nol |
| `BackEnd/` | kosong | tidak disentuh hari ini |
| Aset (logo, foto produk) | **belum ada** | disiapkan slot + fallback (§8) |

---

## 1. Definisi "selesai hari ini"

Hari ini **bukan** seluruh aplikasi. Targetnya satu hal: **aplikasi bisa dijalankan, dinavigasi, dan terlihat sesuai design system**, tanpa satu pun tombol mati.

- [ ] `npm run dev` jalan, `npm run build` sukses tanpa error TypeScript
- [ ] Beranda, Katalog, Detail Produk, Masuk, Daftar, Lupa Password **berfungsi dengan data mock**
- [ ] Header/footer/skip-link konsisten di semua halaman
- [ ] Semua rute lain **ada** sebagai halaman placeholder berlabel "Segera hadir" (tidak ada 404 liar)
- [ ] Guard peran bekerja dengan sesi mock (guest / pembeli / admin)
- [ ] 3 state wajib (loading skeleton, empty, error) ada di setiap halaman data
- [ ] Uji 375 px & 1440 px tanpa horizontal scroll
- [ ] "Reduce motion" aktif → tidak ada animasi tersisa
- [ ] Tab-only: semua kontrol terjangkau, fokus terlihat

---

## 2. Keputusan teknis (sudah saya tetapkan — bilang kalau mau beda)

| Hal | Default yang saya pilih | Alasan | Alternatif |
|---|---|---|---|
| Package manager | **npm** | sudah ada, tidak perlu setup | `corepack enable pnpm` |
| Tailwind | **v4** (`@tailwindcss/vite` + `@theme` di CSS) | `npm i tailwindcss` sekarang memasang v4; lebih cepat, tanpa PostCSS config | pin `tailwindcss@3.4` + `tailwind.config.ts` persis §11 DESIGN-SYSTEM |
| Motion library | paket **`motion`** (`import { motion } from "motion/react"`) | Framer Motion sudah berganti nama jadi `motion`; API sama | `framer-motion@11` (masih jalan) |
| Font | **self-host** `@fontsource-variable/inter` + `@fontsource-variable/plus-jakarta-sans` | menghindari request ke Google Fonts → CLS & privasi lebih baik | `<link>` Google Fonts |
| Data layer | **fixture TS + `VITE_USE_MOCK`** | tanpa server, bisa disuntik latency & error untuk menguji 3 state | MSW (~30 menit setup tambahan) |
| Sesi | `AuthContext` + `localStorage` (mock) | cukup untuk guard peran hari ini | — |
| Bahasa UI | Indonesia, sapaan **"Anda"** | konsisten dengan teks pesan di §3 kontrak | — |

> **Catatan Tailwind v4 vs §11 DESIGN-SYSTEM:** dokumen menulis `tailwind.config.ts` (gaya v3). Di v4 token pindah ke blok `@theme` di `styles/index.css`. **Nama token tetap identik** (`bg`, `surface`, `accent`, …), jadi kepatuhan terhadap DESIGN-SYSTEM tidak berubah — hanya lokasi filenya. Kalau dosen memeriksa file `tailwind.config.ts` secara literal, pakai alternatif v3.4.

---

## 3. Struktur folder

```
FrontEnd/
├─ public/
│  ├─ brand/                 logo.svg · logo-mark.svg · favicon.svg
│  └─ img/
│     ├─ produk/             <slug>.webp — 600×600, ≤ 120 KB
│     └─ paket/              <slug>.webp
├─ src/
│  ├─ main.tsx               entry: font, CSS, providers
│  ├─ App.tsx                layout + <Outlet> + skip link
│  ├─ routes.tsx             definisi rute + lazy + guard
│  ├─ styles/index.css       @theme token + base + @media reduced-motion
│  ├─ types/
│  │  ├─ api.ts              ApiOk / ApiErr / Meta
│  │  └─ models.ts           Produk, Varian, Paket, User, Keranjang
│  ├─ lib/
│  │  ├─ api.ts              client + normalisasi error + abort
│  │  ├─ format.ts           rupiah(), tanggal(), labelStatusStok()
│  │  ├─ cn.ts               penggabung className
│  │  └─ viewTransition.ts   withViewTransition() (DESIGN-SYSTEM §8)
│  ├─ mocks/
│  │  ├─ seed.ts             data §10.3 (D11–D13)
│  │  ├─ handlers.ts         pemetaan URL → data + latency/error
│  │  └─ index.ts            mockFetch()
│  ├─ hooks/
│  │  ├─ useSmoothScroll.ts  Lenis (satu instance)
│  │  ├─ useReducedMotion.ts
│  │  ├─ useAsync.ts         data/loading/error + retry
│  │  └─ useCountdown.ts     untuk QRIS nanti (disiapkan, belum dipakai)
│  ├─ context/
│  │  ├─ AuthContext.tsx     user, role, login/logout mock
│  │  └─ CartContext.tsx     badge header (mock)
│  ├─ components/
│  │  ├─ ui/                 Button, Input, Badge, Card, Modal, Toast,
│  │  │                      Skeleton, EmptyState, ErrorState, QtyStepper, Tabs
│  │  ├─ layout/             Header, Footer, SkipLink, MobileNav, PageShell
│  │  ├─ product/            ProductCard, ProductGrid, ProductImage,
│  │  │                      PriceTag, StockBadge, CategoryCard
│  │  └─ states/             PageSkeleton, SectionSkeleton
│  └─ pages/
│     ├─ beranda/            BerandaPage + sections/
│     ├─ katalog/            KatalogPage
│     ├─ produk/             ProdukDetailPage
│     ├─ auth/               Masuk · Daftar · Lupa (3 langkah)
│     ├─ account/            Keranjang · Checkout · Pesanan · Profil (placeholder)
│     ├─ admin/              Dashboard · Inventaris · Pesanan · Laporan (placeholder, lazy)
│     └─ NotFoundPage.tsx
```

**Aturan:** `pages/` hanya merangkai; logika di `hooks/`, tampilan kecil di `components/`. Tidak ada `fetch` di dalam komponen halaman.

---

## 4. Peta rute + code splitting

| Rute | Halaman | Chunk | Hari ini |
|---|---|---|---|
| `/` | Beranda | inti | ✅ penuh |
| `/katalog` | Katalog | inti | ✅ penuh |
| `/produk/:id` | Detail produk | inti | ✅ penuh |
| `/masuk` | Login | inti | ✅ penuh |
| `/daftar` | Registrasi | inti | ✅ penuh |
| `/lupa`, `/lupa/otp`, `/lupa/password` | Lupa password (1 komponen, 3 langkah) | inti | ✅ penuh |
| `/keranjang` | Keranjang | lazy | ⬜ placeholder |
| `/checkout`, `/bayar/:kode` | Checkout & QRIS | **lazy** | ⬜ placeholder |
| `/pesanan`, `/pesanan/:kode` | Pesanan | lazy | ⬜ placeholder |
| `/profil` | Profil & alamat | lazy | ⬜ placeholder |
| `/admin/*` | Admin (4 sub-halaman) | **lazy, terpisah** | ⬜ placeholder |
| `*` | 404 | inti | ✅ |

**Guard peran** (`routes.tsx`, satu komponen `RequireRole`):

| Peran | Boleh | Ditolak |
|---|---|---|
| Guest | `/`, `/katalog`, `/produk/*`, `/masuk`, `/daftar`, `/lupa*` | sisanya → `/masuk` |
| Pembeli | semua rute pembeli | `/admin/*` → 403 |
| Admin | hanya `/admin/*` + `/masuk` | rute pembeli → 403 |

> Placeholder bukan tombol mati: tiap placeholder menampilkan judul halaman + "Bagian ini dikerjakan pada fase berikutnya" + tombol kembali. Ini memenuhi §14 DoD "tidak ada tombol mati".

---

## 5. Lapisan data (mock-first, kontrak nyata)

Alur satu arah: **page → hook (`useAsync`) → `lib/api.ts` → (mock / FastAPI)**. Komponen tidak tahu sumbernya.

| Berkas | Tanggung jawab |
|---|---|
| `types/api.ts` | `{ ok: true, data }` / `{ ok: false, message }` sesuai §3.1 |
| `lib/api.ts` | `apiGet/apiPost/apiPatch`, bangun URL, timeout + `AbortController`, lempar `ApiError` berisi `message` dari server |
| `mocks/seed.ts` | data §10.3, **uang integer rupiah**, tanggal ISO |
| `mocks/handlers.ts` | cocokkan `method + path`, kembalikan data; latency 250–400 ms; tombol `VITE_MOCK_ERROR=1` untuk menguji state error |
| `context/AuthContext.tsx` | `login()` memanggil `/auth/login` mock; simpan `{user_id, nama, role}` |

**Endpoint yang di-mock hari ini** (persis §3 kontrak, supaya nanti cukup ganti `VITE_USE_MOCK=false`):

`GET /api/beranda` · `GET /api/produk` · `GET /api/produk/:id` · `POST /api/auth/login` · `POST /api/auth/register` · `POST /api/auth/otp/request` · `POST /api/auth/otp/verify` · `POST /api/auth/password/reset` · `GET /api/auth/me` · `GET /api/keranjang` (hanya untuk badge)

**Dua detail yang mudah terlewat:**

1. **Path gambar.** Kontrak mengembalikan `foto: "/uploads/produk/1.jpg"` (dilayani backend). Di mock ganti jadi `/img/produk/<slug>.webp`. Di `ProductImage`, jika path diawali `/uploads`, tempel `import.meta.env.VITE_API_URL` di depannya — supaya saat backend asli masuk, gambar tidak pecah.
2. **`status_stok` dihitung backend** (`tersedia` >5 · `menipis` 1–5 · `habis` 0). FE **tidak** menghitung sendiri; mock menyediakan nilainya agar aturan tidak terduplikasi.

**Data seed (mengikuti keputusan D11–D13, jangan dikarang):**

| Item | Nilai |
|---|---|
| Produk utama | **Tembakau Linting Klasik Nusantara** — Rp35.000, stok 50 |
| Varian | 100 g & 150 g · rasa **Original, Menthol, Mild** |
| Paket | Bundling Pemula · Bundling Lengkap Tisman Bako (150 g, Mild) |
| Lain | Filter Karbon Premium (1 pack) · Kotak Simpan Aksesori |
| Pesanan contoh | `TRX-2026001` — total **Rp82.000**, resi `JNE-998123456` |
| Akun pembeli | `budi@gmail.com` / `Pembeli123` (Budi Santoso, Pekanbaru 28111) |
| Akun admin | `admin` / `Admin123` |
| Ongkir | zona A (28111): J&T 10.000 / JNE 12.000 · zona B: 12.000 / 14.000 |

> ❓ **D10 masih terbuka** (harga varian). Untuk mock hari ini: 100 g = harga dasar, 150 g = harga dasar +50%, ditandai `// TODO D10` di `seed.ts`. Jangan tanam rumus itu di komponen — cukup di data, supaya mudah diganti setelah kamu dan dosen memutuskan.

---

## 6. Inventaris komponen

Dari DESIGN-SYSTEM §12, ditambah yang dibutuhkan rute hari ini.

| Komponen | Varian / props penting | Dipakai di |
|---|---|---|
| `Button` | `primary` \| `secondary` \| `ghost`; tinggi 44 px; `asChild` untuk link | semua |
| `Input` | label di atas, error di bawah, `aria-invalid` + `aria-describedby`, tinggi 48 px | auth, katalog |
| `Badge` | `ok` \| `warn` \| `danger` — otomatis dari `status_stok` | kartu & detail |
| `Card` | `bg-surface rounded-2xl border border-border p-6` | beranda, katalog |
| `Modal` | `glass`, fokus terjebak, `Esc`, `role="dialog"` | konfirmasi (disiapkan) |
| `Toast` | `role="status"` | feedback simpan/tambah |
| `Skeleton` | `animate-pulse bg-surface-2 rounded-xl` | 3 state |
| `EmptyState` | ikon + pesan + aksi | katalog kosong, keranjang kosong |
| `ErrorState` | pesan + tombol **Coba lagi** | semua halaman data |
| `QtyStepper` | `−` / angka / `+`, ditahan di stok, `aria-live` | detail (disiapkan) |
| `Tabs` | filter status | katalog kategori |
| `SkipLink` | elemen pertama, ke `#main` | layout |
| `Header` | sticky, `.glass`, badge keranjang, menu per peran | layout |
| `MobileNav` | bottom sheet / drawer | layout |
| `ProductCard` | gambar 1:1, nama, kategori, harga, `Badge`, `+ Keranjang` | beranda, katalog |
| `ProductImage` | `aspect-square`, `width/height`, `loading=lazy`, `onError` → fallback | kartu & detail |
| `CategoryCard` | 5 kategori, ikon + jumlah produk | beranda |
| `PageSkeleton` | kerangka header + grid | semua halaman data |

**Aturan konsistensi yang wajib dipatuhi** (§12): satu konsep satu label (`+ Keranjang`, bukan `+ Tambah`) · aksi destruktif selalu `danger` · satu `primary` per layar · ikon `+` hanya untuk membuat/menambah.

---

## 7. Token: dari DESIGN-SYSTEM ke kode

Semua nama token **sama persis** dengan §2 dan §11 dokumen — hanya lokasinya di `@theme` (Tailwind v4):

- **Warna:** `bg #1f1813` · `surface #241d18` · `surface-2 #2c241d` · `border #483b2f` · `text #f7f0e4` · `muted #c6b8a6` · `accent #e8b268` · `accent-soft #f6d28e` · `ok #7fae8f` · `danger #f8b6a8`
- **Font:** `sans` = Inter · `display` = Plus Jakarta Sans
- **Radius:** `xl` 12 px (input) · `2xl` 16 px (kartu) · `full` (tombol/badge)
- **Shadow:** `card` · `glow` (persis §5)
- **Durasi:** `--dur-fast` 120 ms · `--dur-base` 200 ms · `--dur-slow` 320 ms
- **Easing:** `--ease-out` `cubic-bezier(.2,.8,.2,1)`
- **Spacing:** hanya 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96
- **Grid konten:** `max-w-[1240px] mx-auto px-4 sm:px-6`
- **Blok `@media (prefers-reduced-motion: reduce)`** di `index.css`: durasi animasi & transisi jadi 0,01 ms

Larangan keras: **tidak ada hex baru di luar token** — varian pakai opacity (`bg-accent/10`).

---

## 8. Aset gambar (logo & foto produk)

Kamu bilang logo dan foto produk akan dimasukkan nanti — jadi hari ini **siapkan salurannya**, bukan menunggu asetnya.

| Aset | Lokasi | Spesifikasi | Kalau belum ada |
|---|---|---|---|
| Logo penuh | `public/brand/logo.svg` | SVG, tinggi ≥ 32 px terbaca, versi terang di latar gelap | komponen `Logo` tampilkan **wordmark teks** `font-display text-accent` |
| Logo ringkas | `public/brand/logo-mark.svg` | persegi, untuk favicon & mobile | inisial "TB" dalam kotak `rounded-full` |
| Favicon | `public/brand/favicon.svg` | 32×32 | ikon bawaan Vite diganti nanti |
| Foto produk | `public/img/produk/<slug>.webp` | **600×600**, ≤ 120 KB, latar seragam | `placeholder-produk.svg` (warna token) |
| Foto paket | `public/img/paket/<slug>.webp` | 600×600 | sama |
| Foto hero | `public/img/hero.webp` | 1200×800, `fetchpriority="high"` | gradien `surface-2` + teks |

Aturan teknis:

- Format **WebP** (fallback JPG hanya bila perlu); nama file = slug produk, mis. `tembakau-linting-klasik-nusantara.webp`.
- `ProductImage` **wajib** menulis `width` & `height` eksplisit + `aspect-square` → mencegah CLS.
- `onError` → ganti ke `placeholder-produk.svg` (jangan biarkan ikon rusak).
- Ganti logo nanti = **cukup timpa file**, tidak menyentuh komponen.

---

## 9. Urutan kerja hari ini

Enam blok. Setiap blok punya kriteria lolos — kalau waktu habis, kamu tetap punya hasil yang bisa ditunjukkan.

| # | Blok | Durasi | Hasil | Lolos jika |
|---|---|---|---|---|
| **1** | **Fondasi** | 60′ | `git init`, Vite + React 19 + TS, Tailwind v4, `@theme` token, font self-host, alias `@/`, router kosong | `npm run dev` & `npm run build` hijau; token muncul di kelas `bg-surface` |
| **2** | **Design system jadi komponen** | 90′ | `ui/`: Button, Input, Badge, Card, Skeleton, EmptyState, ErrorState, Toast, SkipLink | semua varian tampil di halaman `/kilat` (halaman internal sementara, dihapus di akhir) |
| **3** | **Layout + navigasi + guard** | 45′ | Header `.glass`, Footer, MobileNav, `RequireRole`, AuthContext mock, 404 | login mock sebagai admin → `/admin` terbuka, `/katalog` ditolak |
| **4** | **Beranda** | 90′ | Hero, 5 kategori, Pilihan Minggu Ini, Rekomendasi Paket + GSAP reveal (lazy) | skeleton → data muncul; `prefers-reduced-motion` → tanpa animasi |
| **5** | **Katalog + detail** | 90′ | Grid + search + filter kategori/harga + sort + pagination; detail + varian + stok | produk stok 0 → `+ Keranjang` disabled + `aria-disabled` |
| **6** | **Auth + placeholder + polish** | 60′ | Masuk, Daftar (validasi 21+, email, password, no HP), Lupa 3 langkah; semua route placeholder | pesan error **persis** §3 kontrak; tab-only lolos; 375 px bersih |

**Total ≈ 7 jam.** Urutannya sengaja begini: blok 2 dan 3 adalah fondasi yang membuat blok 4–6 cepat, jadi **jangan** lompat ke beranda sebelum komponen dasar ada.

**Milestone antara:** selesai blok 3 = aplikasi sudah "berbentuk" (bisa ditunjukkan). Selesai blok 5 = inti belanja terlihat. Blok 6 = layak di-screenshot untuk laporan.

---

## 10. Verifikasi sebelum menutup hari

| Uji | Cara | Ekspektasi |
|---|---|---|
| Build | `npm run build` | 0 error, 0 warning TypeScript |
| Bundle awal | `npx vite-bundle-visualizer` atau tab Network | < 200 KB gzip; chunk admin **tidak** terunduh dari beranda |
| 375 px | DevTools responsive | tanpa scroll horizontal, target sentuh ≥ 44 px |
| 1440 px | DevTools | konten maksimal 1240 px, tidak melar |
| Reduced motion | Windows → Settings → Accessibility → Visual effects → matikan animation | Lenis mati, GSAP mati, tetap terbaca |
| 3 state | `VITE_MOCK_ERROR=1` lalu muat ulang | muncul `ErrorState` + tombol "Coba lagi" berfungsi |
| Tab-only | navigasi pakai `Tab` saja | skip link muncul pertama, fokus terlihat (`ring-accent`) |
| Pesan error | bandingkan dengan §3.2 kontrak | **sama persis**, jangan diperhalus |

---

## 11. Risiko hari ini & cara menanganinya

| Risiko | Dampak | Pencegahan |
|---|---|---|
| Scope creep ke admin/checkout | fondasi tidak selesai | admin & checkout **tetap placeholder** hari ini |
| Lenis + GSAP dobel RAF | scroll patah, jank | satu instance Lenis di root, `lenis.on('scroll', ScrollTrigger.update)`, tanpa `scrollerProxy` |
| Tailwind v4 vs §11 (v3) | bingung saat mengikuti dokumen | putuskan di blok 1, jangan di tengah |
| Aset belum ada | halaman terlihat kosong | fallback SVG sudah jadi bagian `ProductImage`, bukan tambalan |
| React 19 + peer dependency lama | `npm i` gagal | pakai `motion` (bukan `framer-motion@10`), `lenis`, `@gsap/react` versi terbaru |
| Data mock "mengarang" | ditolak dosen | seed **wajib** dari §10.3 (D11–D13), bukan improvisasi |
| Harga varian (D10) belum diputuskan | subtotal beda saat backend masuk | rumus hanya di `seed.ts`, ditandai `TODO D10` |

---

## 12. Yang sengaja ditunda (dan kapan diambil)

| Bagian | Alasan | Fase |
|---|---|---|
| Keranjang penuh (CRUD, stepper) | butuh kontrak stok dari BE | Fase 3 |
| Checkout + QRIS + countdown | butuh ongkir & pembayaran final | Fase 4 |
| Pesanan pembeli & admin | data pesanan bergantung DB | Fase 5 & 7 |
| Admin inventaris, laporan, ekspor .xlsx | butuh endpoint & file | Fase 6 & 7 |
| GSAP pin/parallax | dilarang §6.4 DESIGN-SYSTEM | — |
| Integrasi ongkir API nyata | zona D9 sudah cukup untuk demo | setelah demo |

---

## 13. Langkah pertama (5 menit ke depan)

1. `git init` di root proyek + `.gitignore` (`node_modules`, `dist`, `.env*`)
2. Scaffold Vite React-TS di dalam `FrontEnd/` (bukan di root — `BackEnd/` harus tetap bersih)
3. Pasang `tailwindcss @tailwindcss/vite`, `react-router-dom`, `motion`, `lenis`, `gsap @gsap/react`, `@fontsource-variable/*`
4. Tulis `styles/index.css` dengan `@theme` dari §7 dokumen ini
5. Jalankan `npm run dev` → pastikan `bg-surface` dan `text-accent` merender warna yang benar **sebelum** menulis komponen apa pun

Kalau langkah 5 belum benar, jangan lanjut ke blok 2 — semua komponen akan mewarisi kesalahan token.

---

## 14. Lampiran — Alur "Tambah Produk" (UC-08, Fase 6)

Ditambahkan 12 Desember 2026 untuk menjawab pertanyaan "apakah nanti ada fitur menambahkan barang, dan seperti apa UI-nya".

### 14.1 Dua hal yang sering tertukar — jangan disatukan

| | **Tambah Produk** (master data) | **Catat Barang Masuk** (restock) |
|---|---|---|
| Use case | UC-08 | UC-08 (sub-alur Restock) |
| Artinya | Produk **baru** masuk ke katalog | Produk **yang sudah ada** bertambah stoknya |
| Menyentuh | tabel `produk` (+ `produk_varian`) | tabel `mutasi_stok` + `produk.stok` |
| Endpoint | `POST /api/admin/produk` (multipart) | `POST /api/admin/barang-masuk` |
| Field wajib | nama, kategori, harga, foto, status | produk, qty, tanggal, **pemasok** |
| Pesan error khas | `Foto harus berformat JPG/PNG maksimal 2 MB.` | `Jumlah kuantitas barang masuk harus lebih dari 0 dan data wajib diisi` |

Keduanya tombol berbeda di halaman yang sama (`/admin/inventaris`). Menyatukannya akan melanggar T12 saat sidang.

### 14.2 Alur UI

```
/admin/inventaris
   │
   ├─ [ + Tambah Produk ]  ← ikon "+" hanya untuk aksi membuat data (DESIGN-SYSTEM §12)
   │        │
   │        ▼
   │   Modal (desktop, max 560 px)  ·  bottom sheet layar penuh (mobile)  ·  .glass
   │   ├─ nama produk
   │   ├─ kategori (Tembakau / Papir / Filter / Aksesori / Paket)
   │   ├─ deskripsi
   │   ├─ harga satuan (integer rupiah)
   │   ├─ stok awal  ← lihat §14.6 (butuh keputusan)
   │   ├─ foto: dropzone + pratinjau (JPG/PNG ≤ 2 MB)
   │   └─ status: aktif / nonaktif
   │        │
   │        ├─ [Batal]  → modal tutup, fokus kembali ke tombol pemicu
   │        └─ [Simpan Produk]  → tombol berubah loading (teks + spinner halus)
   │                 │
   │                 ├─ gagal → pesan di bawah field terkait (aria-invalid), modal TETAP terbuka, isian dipertahankan
   │                 └─ sukses → modal tutup → Toast role="status" "Produk berhasil ditambahkan"
   │                              → baris baru muncul di tabel inventaris
```

**Aturan modal** (§10 DESIGN-SYSTEM): `role="dialog"`, `aria-modal="true"`, fokus masuk ke field pertama, `Esc` menutup, fokus kembali ke pemicu, target sentuh ≥ 44 px.

**Pratinjau foto tanpa server:** `URL.createObjectURL(file)` saat file dipilih, `URL.revokeObjectURL` saat modal ditutup — supaya admin melihat hasilnya sebelum diunggah. Saat backend ada, file dikirim sebagai `multipart/form-data`; di mock, cukup disimpan di memori.

### 14.3 Setelah disimpan, UI mana yang berubah

Pertanyaan "apakah ada UI yang muncul" jawabannya **ya, di tiga tempat**, tapi tidak semuanya otomatis:

| Lokasi | Berubah? | Syarat |
|---|---|---|
| Tabel `/admin/inventaris` | ✅ langsung | selalu — ini konfirmasi utama |
| `/katalog` (publik) | ✅ | hanya jika `status = aktif` **dan** `stok > 0` |
| Beranda → "Pilihan Minggu Ini" | ❌ tidak otomatis | ini **kurasi**, bukan daftar terbaru. Perlu penanda khusus (mis. `is_pilihan_minggu_ini`) |
| Beranda → "Rekomendasi Paket" | ❌ | hanya produk yang masuk `paket_item` |

Konsekuensi desain: setelah menambah produk, **jangan** arahkan admin ke beranda lalu bingung produknya tidak ada. Arahkan ke tabel inventaris + toast. Kalau produk baru ingin tampil di beranda, itu aksi terpisah (kurasi), bukan efek samping penambahan.

### 14.4 Pembaruan data di FE

- Setelah sukses: `mutate()` pada daftar inventaris → **tanpa** reload halaman penuh.
- Sinkronisasi ke katalog: katalog memuat ulang saat dibuka (bukan realtime). Tidak perlu WebSocket — jangan menambah kompleksitas yang tidak diminta.
- Gagal: **jangan** tinggalkan baris "hantu" di tabel. Kalau memakai optimistic update, wajib ada rollback.

### 14.5 Validasi (klien **dan** server)

| Field | Aturan | Pesan (harus persis) |
|---|---|---|
| Foto | JPG/PNG, ≤ 2 MB | `Foto harus berformat JPG/PNG maksimal 2 MB.` |
| Nama | wajib, tidak kosong | `Nama produk wajib diisi` |
| Harga | integer > 0 | `Harga produk harus lebih dari 0` |
| Kategori | salah satu dari 5 | — |

Kalau kamu hanya memvalidasi di klien, backend asli akan menerima file 8 MB. §14 DoD menuntut **keduanya**.

### 14.6 Dua keputusan yang perlu diambil sebelum Fase 6

1. **Stok awal saat membuat produk.** Spesifikasi tidak mengaturnya. Usulan: izinkan `stok_awal`, dan backend **otomatis** mencatatnya sebagai mutasi `masuk` dengan keterangan "Stok awal". Tanpa ini, laporan mutasi tidak akan cocok dengan stok di tabel produk (dan itu akan ditanya saat sidang).
2. **Hapus produk yang sudah punya riwayat pesanan.** `DELETE` murni akan memutus `pesanan_item` lama. Usulan: `DELETE /api/admin/produk/:id` hanya menghapus produk **tanpa** riwayat; selain itu ubah `status` jadi `nonaktif` (soft delete). Tanyakan ke temanmu apakah FK-nya `ON DELETE RESTRICT`.

Keduanya ❓ **PERLU KONFIRMASI** — catat sebagai D16 & D17 di `Spesifikasi-Teknis-Final.md` §11 setelah disepakati.
