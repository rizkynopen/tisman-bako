# Design System & Standar Frontend — Tisman Bako

**Stack:** React 19 + Vite + TypeScript + Tailwind CSS · FastAPI
**Berlaku untuk:** seluruh halaman pembeli & admin
**Sumber warna/tipe:** prototype `Tisman Bako#Final.html` (sudah tervalidasi)

---

## 1. Prinsip

1. **Gelap, hangat, tenang.** Latar cokelat tua + aksen amber. Tidak ada putih polos.
2. **Motion melayani makna** — hanya untuk hierarki, umpan balik, dan transisi ruang. Bukan dekorasi.
3. **Bisa dipakai tanpa mouse, tanpa animasi, tanpa warna.** Fokus keyboard, `prefers-reduced-motion`, dan kontras wajib.
4. **Cepat itu fitur.** Target LCP < 2,5 s pada 4G lambat.

---

## 2. Token warna

| Token Tailwind | Hex | Pemakaian |
|----------------|-----|-----------|
| `bg` | `#1f1813` | latar halaman |
| `surface` | `#241d18` | kartu/panel |
| `surface-2` | `#2c241d` | kartu di atas kartu, header sticky |
| `border` | `#483b2f` | garis 1px |
| `text` | `#f7f0e4` | teks utama |
| `muted` | `#c6b8a6` | teks sekunder (kontras ≥ 4,5:1 di `bg`) |
| `accent` | `#e8b268` | tombol utama, harga, state aktif |
| `accent-soft` | `#f6d28e` | hover/glow, countdown |
| `ok` | `#7fae8f` | status Tersedia |
| `warn` | `#e8b268` | status Stok Menipis |
| `danger` | `#f8b6a8` | status Habis, aksi Hapus |

**Aturan:** jangan pakai warna di luar tabel ini. Butuh varian? pakai opacity Tailwind (`bg-accent/10`), bukan hex baru.

---

## 3. Tipografi

| Peran | Font | Ukuran | Berat | Line-height | Tailwind |
|-------|------|--------|-------|-------------|----------|
| Display / H1 | Plus Jakarta Sans | 48–64 px | 800 | 1,05 | `font-display text-5xl font-extrabold tracking-tight` |
| H2 | Plus Jakarta Sans | 32 px | 800 | 1,15 | `text-[32px] font-extrabold` |
| H3 | Plus Jakarta Sans | 20 px | 700 | 1,3 | `text-xl font-bold` |
| Body | Inter | 16 px | 400 | 1,6 | `text-base` |
| Body kecil | Inter | 14 px | 400 | 1,55 | `text-sm` |
| Label/eyebrow | Inter | 12 px | 600 | 1,2 | `text-xs uppercase tracking-[0.18em]` |
| Harga | Plus Jakarta Sans | 20–26 px | 800 | 1,1 | `font-display text-accent` |
| Angka KPI | Plus Jakarta Sans | 32 px | 800 | 1 | `font-display text-[32px]` |

**Hierarki:** maksimal **3 ukuran** menonjol per layar. Judul halaman → subjudul → isi. Jangan ada dua elemen dengan bobot 800 bersebelahan.

---

## 4. Spacing & grid

**Skala 4px** (hanya nilai ini): `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96`

| Konteks | Nilai |
|---------|-------|
| Padding kartu | `p-6` (24) |
| Gap antar kartu | `gap-6` (24) |
| Jarak antar section | `py-16` (64) desktop · `py-10` (40) mobile |
| Max width konten | `max-w-[1240px] mx-auto px-4 sm:px-6` |
| Grid katalog | `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6` |
| Grid KPI admin | `grid grid-cols-2 lg:grid-cols-5 gap-4` |

**Breakpoint:** `sm 640` · `md 768` · `lg 1024` · `xl 1280`. Uji minimal di **375 px** dan **1440 px**.

---

## 5. Radius, border, shadow, glass

| Elemen | Radius | Catatan |
|--------|--------|---------|
| Tombol, chip, badge | `rounded-full` | pill — konsisten di semua tombol |
| Kartu, panel, modal | `rounded-2xl` (16) | jangan campur 12/20/24 |
| Input | `rounded-xl` (12) | |

```css
/* shadow standar */
--shadow-card: 0 1px 0 rgba(255,255,255,.04) inset, 0 8px 24px rgba(0,0,0,.35);
--shadow-glow: 0 0 0 1px rgba(232,178,104,.25), 0 8px 32px rgba(232,178,104,.18);
```

**Glassmorphism — hanya untuk elemen mengapung di atas konten:**

```css
.glass {
  background: color-mix(in srgb, #241d18 72%, transparent);
  backdrop-filter: blur(18px) saturate(140%);
  border: 1px solid rgba(247,240,228,.10);
  box-shadow: var(--shadow-card);
}
```

Dipakai di: header sticky, bottom sheet mobile, dialog, toast. **Jangan** untuk kartu produk/konten utama — bikin teks susah dibaca.

**Blur:** maksimal `backdrop-blur-xl`; `blur` pada teks hanya untuk dekorasi yang `aria-hidden`.

---

## 6. Motion

### 6.1 Durasi & easing (wajib seragam)

| Token | Nilai | Dipakai untuk |
|-------|-------|---------------|
| `--dur-fast` | 120 ms | hover, focus, warna |
| `--dur-base` | 200 ms | tombol, card lift, accordion |
| `--dur-slow` | 320 ms | modal, drawer, page transition |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | masuk |
| `--ease-in-out` | `cubic-bezier(.4,0,.2,1)` | perluasan |

**Aturan keras:** tidak ada animasi > 400 ms untuk interaksi; tidak ada `linear` untuk gerak; tidak ada animasi yang menunda aksi pengguna.

### 6.2 Pembagian tugas library

| Kebutuhan | Pakai | Jangan |
|-----------|-------|--------|
| Hover, tekan, fade kecil | **CSS transition/Tailwind** | GSAP |
| Masuk/keluar komponen (modal, list stagger) | **Framer Motion** | animasi CSS manual |
| Scroll reveal section | **GSAP ScrollTrigger** | IntersectionObserver buatan sendiri |
| Smooth scroll halaman | **Lenis** | `scroll-behavior: smooth` global |
| Transisi antar-route | **View Transition API** (`startViewTransition`) + fallback fade | full-page transition berat |

### 6.3 Lenis + GSAP — implementasi disepakati

- **Satu instance Lenis** di root (`useLenis`), `lenis.raf` didorong dari satu `requestAnimationFrame`.
- `ScrollTrigger.scrollerProxy` **tidak perlu** — cukup `lenis.on('scroll', ScrollTrigger.update)`.
- Hanya **`transform` & `opacity`** yang dianimasikan (GPU). Jangan animasi `top/left/width/height` untuk elemen list.
- Stagger maksimal 60 ms antar item, total ≤ 400 ms.
- **Wajib** mati total saat `prefers-reduced-motion: reduce` (lihat §7).

### 6.4 Larangan

- ❌ Parallax pada teks isi
- ❌ Animasi berulang tanpa henti (kecuali indikator loading)
- ❌ Animasi saat scroll yang menggeser layout (`pin` pada konten utama)
- ❌ Motion pada tabel data admin (memperlambat pemindaian)

---

## 7. Reduced motion (wajib, bukan opsional)

Satu hook global `useReducedMotion()` → bila `true`:

| Fitur | Perilaku |
|-------|----------|
| Lenis | `destroy()`, kembali ke scroll native |
| GSAP ScrollTrigger | semua animasi `ScrollTrigger.disable(false, true)` dan elemen langsung `opacity:1` |
| Framer Motion | `<MotionConfig reducedMotion="user">` |
| View Transition | `document.startViewTransition` **tidak dipanggil** |
| CSS | `@media (prefers-reduced-motion: reduce) { *,*::before,*::after { animation-duration:.01ms!important; transition-duration:.01ms!important } }` |

Uji: aktifkan "Reduce motion" di OS → seluruh halaman harus tetap terbaca dan bisa dioperasikan.

---

## 8. View Transition API

```ts
// src/lib/viewTransition.ts
export function withViewTransition(update: () => void) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const supported = "startViewTransition" in document;
  if (!supported || reduce) return update();
  (document as any).startViewTransition(update);
}
```

Aturan:
- Dipakai **hanya** pada navigasi route, maksimal 320 ms.
- Beri `view-transition-name` pada **satu** elemen yang memang berlanjut (mis. gambar produk → header detail).
- Jangan dipakai saat submit form atau aksi destruktif.
- Selalu sediakan fallback (fungsi di atas sudah menanganinya).

---

## 9. Performance budget

| Metrik | Target |
|--------|--------|
| LCP (4G lambat) | < 2,5 s |
| CLS | < 0,1 |
| Bundle awal (gzip) | < 200 KB |
| Per-route chunk | < 60 KB |
| Gambar kartu | ≤ 120 KB, `width/height` eksplisit |

**Checklist implementasi:**

- [ ] Semua halaman admin & checkout dimuat lewat `React.lazy` + `Suspense`
- [ ] `Suspense` fallback = **skeleton**, bukan spinner kosong
- [ ] Gambar `loading="lazy"` + `decoding="async"` (kecuali hero: `fetchpriority="high"`)
- [ ] Font `display=swap`, preconnect ke Google Fonts, atau self-host
- [ ] Tidak ada import library penuh: `import { motion } from "framer-motion"` bukan `import * as`
- [ ] GSAP dimuat **hanya** di halaman yang butuh scroll reveal
- [ ] Semua request: loading state, empty state, error state (3 wajib ada)

**Tiga state wajib per halaman data:**

| State | Tampilan |
|-------|----------|
| Loading | Skeleton dengan bentuk menyerupai konten |
| Empty | Pesan + aksi (mis. "Keranjang masih kosong" + tombol Katalog) |
| Error | Pesan + tombol "Coba lagi" (jangan hanya console.log) |

---

## 10. Aksesibilitas

- Kontras teks ≥ **4,5:1**; elemen fokus ≥ 3:1
- **Skip link** ke `#main` sebagai elemen pertama
- Semua kontrol punya label (`<label for>` atau `aria-label`)
- Fokus terlihat jelas: `focus-visible:ring-2 ring-accent ring-offset-2 ring-offset-bg`
- Ikon dekoratif `aria-hidden="true"`; tombol ikon wajib `aria-label`
- Toast pakai `role="status"`; error form pakai `aria-invalid` + `aria-describedby`
- Dialog: `role="dialog" aria-modal="true"`, fokus masuk, `Esc` menutup, fokus kembali ke pemicu
- Target sentuh minimal **44×44 px**
- Urutan heading tidak melompat (h1 → h2 → h3)

---

## 11. Pemetaan ke `tailwind.config.ts`

```ts
theme: {
  extend: {
    colors: {
      bg: "#1f1813", surface: "#241d18", "surface-2": "#2c241d",
      border: "#483b2f", text: "#f7f0e4", muted: "#c6b8a6",
      accent: "#e8b268", "accent-soft": "#f6d28e",
      ok: "#7fae8f", danger: "#f8b6a8",
    },
    fontFamily: {
      sans: ["Inter", "system-ui", "sans-serif"],
      display: ["Plus Jakarta Sans", "Inter", "sans-serif"],
    },
    borderRadius: { xl: "12px", "2xl": "16px" },
    boxShadow: {
      card: "0 1px 0 rgba(255,255,255,.04) inset, 0 8px 24px rgba(0,0,0,.35)",
      glow: "0 0 0 1px rgba(232,178,104,.25), 0 8px 32px rgba(232,178,104,.18)",
    },
    transitionTimingFunction: { out: "cubic-bezier(.2,.8,.2,1)" },
  },
}
```

---

## 12. Aturan komponen

| Komponen | Aturan |
|----------|--------|
| `Button` | 3 varian: `primary` (amber isi), `secondary` (outline), `ghost`. Tinggi 44 px. **Satu primary per layar** |
| `Badge` | `ok`/`warn`/`danger` — warna otomatis dari status stok |
| `Card` | `bg-surface rounded-2xl border border-border p-6` |
| `Input` | Tinggi 48 px, label di atas, error di bawah (`text-danger text-sm`) |
| `Modal` | `glass`, `rounded-2xl`, max-width 560 px |
| `Table` (admin) | Tanpa animasi; aksi destruktif warna `danger` + dipisah gap |
| `Skeleton` | `animate-pulse bg-surface-2 rounded-xl` |

**Larangan konsistensi** (temuan dari audit prototype Figma):
- satu konsep = satu label (`+ Keranjang`, bukan `+ Tambah`/`+ Keranjang`)
- aksi destruktif **selalu** `danger`
- kembali: `Kembali ke <tujuan>` dengan kapitalisasi seragam
- ikon `+` hanya untuk aksi **membuat/menambah** data
