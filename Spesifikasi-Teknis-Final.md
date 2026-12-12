# Spesifikasi Teknis Final — Tisman Bako

**Sumber:** `class diagram final.pdf`, `diagram.pdf` (use case), `sequence urutan urutan.pdf`, `Skenario_Use_Case_Tisman_Bako_Final final.pdf`, `spesifikasi revisi final.pdf`, dan implementasi `Tisman Bako#Final.html`
**Tujuan:** satu sumber kebenaran untuk mulai coding — alur jelas, tidak ada ambiguitas.
**Disusun:** 12 Desember 2026

---

## 1. Cara memakai dokumen ini

Setiap pernyataan diberi label sumber keputusan:

| Label | Arti |
|-------|------|
| ✅ **SPEC** | Tertulis eksplisit di dokumen (spesifikasi/skenario/class/sequence) |
| 🔧 **IMPL** | Hanya ada di implementasi HTML, tidak di dokumen |
| ⚠️ **KEPUTUSAN** | Dokumen saling bertentangan → saya tetapkan satu pilihan + alasan |
| ❓ **PERLU KONFIRMASI** | Tidak bisa diputuskan dari dokumen; harus dipilih tim/dosen |

Kalau ragu saat coding: cari aturannya di **§11 Keputusan Konflik**. Kalau tidak ada di sana, berarti itu ❓ dan perlu dirapatkan dulu.

---

## 2. Ringkasan sistem

Sistem informasi **Web-Based Tisman Bako** — toko tembakau & perlengkapan racik — dengan dua antarmuka: **storefront pembeli** dan **dashboard administrator**, ditambah **auth** (registrasi, login, lupa password + OTP).

| Aktor | Hak akses |
|-------|-----------|
| **Guest** | Beranda, katalog, detail produk. Tidak bisa keranjang/checkout/profil |
| **Pembeli** | Semua fitur guest + keranjang, beli sekarang, checkout, QRIS, pesanan, profil, alamat |
| **Administrator** | Dashboard, inventaris, paket, barang keluar, laporan, kelola pesanan & pengiriman. **Tidak bisa berbelanja** |

### Batasan global

| Batasan | Nilai | Sumber |
|---------|-------|--------|
| Usia minimum registrasi | 21 tahun (checkbox wajib) | ✅ SPEC |
| Panjang password | ≥ 8 karakter | ✅ SPEC |
| Masa berlaku OTP | **3 menit** | ✅ SPEC |
| Batas waktu pembayaran QRIS | **15 menit** | ✅ SPEC |
| Sesi login idle | **60 menit** | ✅ SPEC |
| Auto-selesai pesanan | **7 hari** setelah resi diinput | ✅ SPEC |
| Ekspedisi | **J&T Reguler** dan **JNE Reguler** saja | ✅ SPEC |
| Metode bayar | **QRIS** saja | ✅ SPEC |
| Format ekspor laporan | **.xlsx** | ✅ SPEC |
| Foto produk | **JPG/PNG, maks 2 MB** | ✅ SPEC |
| Password di DB | **hash (bcrypt/Argon2)** | ✅ SPEC |
| Transport | HTTPS | ✅ SPEC |

---

## 2A. Stack & kebutuhan non-fungsional

> **Revisi 2 — 12 Desember 2026.** Bagian ini ditambahkan setelah ada masukan dari designer.
> Rincian visual (token warna, tipografi, motion, contoh CSS) ada di `DESIGN-SYSTEM.md`.

### 2A.1 Stack implementasi (ditetapkan tim)

| Lapisan | Teknologi |
|---------|-----------|
| Frontend | **React 19 + Vite + TypeScript** |
| Styling | **Tailwind CSS** — token mengikuti `DESIGN-SYSTEM.md` |
| Routing | `react-router-dom` dengan **route-level code splitting** |
| Animasi komponen | **Framer Motion** |
| Smooth scroll & scroll reveal | **Lenis + GSAP ScrollTrigger** |
| Transisi antar-halaman | **View Transition API** + fallback fade |
| Backend | **FastAPI** (Python) + Pydantic v2 + SQLAlchemy 2 |
| Auth | JWT Bearer · password hash **bcrypt** |
| Ekspor laporan | `openpyxl` → `.xlsx` sungguhan (bukan simulasi) |
| Database | MySQL/MariaDB — **dikerjakan tim DB**, lihat §5 sebagai kontrak |

### 2A.2 Kebutuhan non-fungsional (NFR) — wajib, bukan opsional

| ID | Requirement | Kriteria diterima |
|----|-------------|-------------------|
| **NFR-01** | Motion, CSS animation & transition | Durasi baku **120 / 200 / 320 ms**, easing `cubic-bezier(.2,.8,.2,1)`; hanya `transform` & `opacity` yang dianimasikan; tidak ada animasi > **400 ms** untuk interaksi; tidak ada `linear` |
| **NFR-02** | Lenis + GSAP ScrollTrigger | Satu instance Lenis di root; sinkron via `lenis.on('scroll', ScrollTrigger.update)`; stagger ≤ **60 ms**; **dilarang** parallax pada teks isi & `pin` pada konten utama |
| **NFR-03** | Glow, blur, shadow & glassmorphism | Efek hanya untuk elemen **mengapung** (header sticky, modal, toast, bottom sheet); kartu produk/konten utama tetap solid demi kontras; maksimal `backdrop-blur-xl` |
| **NFR-04** | Grid system, typography hierarchy, spacing, responsive | Skala spacing **4 px** (4–96); maksimal **3 ukuran menonjol** per layar; 2 font (Inter + Plus Jakarta Sans); wajib diuji di **375 px** dan **1440 px** |
| **NFR-05** | View Transition API | Hanya untuk navigasi route, ≤ **320 ms**, satu `view-transition-name`; **tidak** dipakai saat submit form atau aksi destruktif; wajib punya fallback bila tidak didukung |
| **NFR-06** | Lazy loading, code splitting, loading state, aksesibilitas, reduced motion | Halaman admin & checkout dimuat via `React.lazy` + `Suspense`; setiap halaman data wajib punya **3 state** (loading skeleton / empty / error); target **LCP < 2,5 s**, **CLS < 0,1**, bundle awal **< 200 KB gzip**; skip link, kontras ≥ 4,5:1, target sentuh ≥ 44 px, `prefers-reduced-motion` **mematikan** Lenis + GSAP + View Transition |

### 2A.3 Konsekuensi NFR terhadap aturan bisnis

| Aturan | Implikasi wajib |
|--------|-----------------|
| R13 produk habis tidak bisa masuk keranjang | Tombol `+ Keranjang` **disabled** + `aria-disabled`, bukan hanya disembunyikan |
| R15 checkout wajib centang T&C | Tombol disabled harus terbaca pembaca layar (`aria-describedby` ke alasan) |
| R16 qty ditahan di batas stok | Umpan balik visual ≤ 200 ms, bukan toast yang menutupi layar |
| R19/R20 ekspor laporan | Proses ekspor `.xlsx` menampilkan loading state (file nyata, bukan simulasi) |
| R12 hapus alamat utama | Dialog konfirmasi wajib `role="dialog"`, fokus terjebak, `Esc` menutup |

> Verifikasi NFR masuk ke **§14 Definition of Done** — use case belum selesai jika salah satu NFR yang relevan dilanggar.

---

## 3. Arsitektur — pola BCE

Struktur dari class diagram: **Boundary** (layar) → **Control** (logika) → **Entity** (data).

### 3.1 Boundary (12 kelas + 2 tambahan dari sequence)

| Boundary | Tanggung jawab | Control pasangan |
|----------|----------------|------------------|
| `LoginView` | Form login | `LoginController` |
| `RegistrasiView` | Form daftar + validasi usia | `RegistrasiController` |
| `LupaPasswordView` | 3 langkah: email → OTP → password baru | `LupaPasswordController` |
| `BerandaView` | Hero, 5 kategori, pilihan minggu ini, rekomendasi paket | `BerandaController` |
| `KatalogView` | Daftar produk, search, filter | `KatalogController` |
| `ProfilView` | Profil, alamat, tab pesanan | `ProfilController` |
| `KeranjangView` | Isi keranjang, qty, hapus | `KeranjangController` |
| `CheckoutView` | Alamat, kurir, QRIS, T&C, ringkasan | `CheckoutController` |
| `PesananView` | Riwayat + detail + konfirmasi terima | `PesananController` |
| `InventarisView` | Produk, stok, barang masuk, barang keluar | `InventarisController` |
| `LaporanProdukView` | Filter + tabel + ekspor | `LaporanProdukController` |
| `PesananPengirimanView` | Daftar pesanan admin + input resi | `PesananPengirimanController` |
| `ProdukDetailView` ⚠️ | Detail produk, varian, qty, beli sekarang | dipakai bersama `KatalogController` / `KeranjangController` |
| `BeliSekarangView` ⚠️ | Alur beli langsung | `BeliSekarangController` |

> ⚠️ **KEPUTUSAN D1:** `ProdukDetailView`, `BeliSekarangView`, dan `BeliSekarangController` **ada di sequence diagram tetapi tidak ada di class diagram**. Keduanya dipakai → **class diagram harus ditambah** agar konsisten. Kalau dosen meminta class diagram jadi acuan tunggal, alternatifnya: lebur `BeliSekarangView` ke `CheckoutView` dan `ProdukDetailView` ke `KatalogView` (tapi sequence jadi tidak cocok). Rekomendasi: tambahkan kelasnya.

### 3.2 Control (12)

`LoginController`, `RegistrasiController`, `LupaPasswordController`, `BerandaController`, `KatalogController`, `ProfilController`, `KeranjangController`, `CheckoutController`, `PesananController`, `InventarisController`, `LaporanProdukController`, `PesananPengirimanController`, `BeliSekarangController` (13 dengan D1).

### 3.3 Entity (10 + 2 tambahan)

| Entity | Atribut inti (dari class diagram) |
|--------|-----------------------------------|
| `UserEntity` | userID, namaLengkap, email, nomorHp, passwordHash, usiaTerverifikasi21Plus |
| `SessionEntity` | sessionID, userID, waktuMulai, waktuKedaluwarsa60Menit, statusAktif |
| `OtpEntity` | otpID, userID, kodeOTP, waktuDibuat, waktuKadaluwarsa3Menit, sudahDigunakan |
| `AlamatEntity` | alamatID, userID, labelAlamat, alamatLengkap, kotaKabupaten, kodePos, isUtama |
| `ProdukEntity` | produkID, namaProduk, kategori, deskripsi, varianBerat, varianRasa, hargaSatuan, stokTersedia |
| `KeranjangEntity` | keranjangID, userIDOrSessionID, daftarItem, subtotal |
| `PesananEntity` | transaksiID, userID, alamatPengirimanID, kurirDipilih, nomorResi, statusPesanan, totalBayar, tanggalTransaksi |
| `PembayaranEntity` | pembayaranID, transaksiID, metodeBayar, kodeQRIS, nominalTagihan, batasWaktu15Menit, statusPembayaran |
| `BarangNonPenjualanEntity` | barangID, namaBarang, jenisBarang, jumlahUnit, kondisiBarang, tanggalCatat |
| `MutasiStokEntity` | mutasiID, produkID, jenisMutasi, jumlah, tanggalMutasi, keterangan |
| `PaketEntity` ⚠️ | (baru) paketID, namaPaket, daftarItem, hargaPaket |
| `PesananItemEntity` ⚠️ | (baru) itemID, transaksiID, produkID, namaSnapshot, qty, hargaSatuan |

> ⚠️ **KEPUTUSAN D2:** `PaketEntity` muncul di sequence (`tampilkanHalamanBeranda`, `BeliSekarangView`) tapi tidak ada di class diagram. `PesananItemEntity` tidak ada di mana pun, padahal pesanan butuh rincian item (snapshot harga & nama). **Keduanya wajib ditambahkan.**

---

## 4. Peta halaman → kelas

| Halaman | Route | Boundary | Control | Entity utama |
|---------|-------|----------|---------|--------------|
| Beranda | `/` | BerandaView | BerandaController | Produk, Paket |
| Katalog | `/katalog` | KatalogView | KatalogController | Produk |
| Detail produk | `/produk/:id` | ProdukDetailView | KatalogController | Produk, Paket |
| Registrasi | `/daftar` | RegistrasiView | RegistrasiController | User, Alamat |
| Login | `/masuk` | LoginView | LoginController | User, Session |
| Lupa password | `/lupa` → `/lupa/otp` → `/lupa/password` | LupaPasswordView | LupaPasswordController | User, Otp |
| Keranjang | `/keranjang` | KeranjangView | KeranjangController | Keranjang, Produk |
| Beli sekarang | `/beli-sekarang` | BeliSekarangView | BeliSekarangController | Produk, Pesanan |
| Checkout | `/checkout` | CheckoutView | CheckoutController | Alamat, Pesanan, Pembayaran |
| Pembayaran QRIS | `/bayar/:trx` | CheckoutView | CheckoutController | Pembayaran |
| Pesanan saya | `/pesanan` | PesananView | PesananController | Pesanan |
| Detail pesanan | `/pesanan/:trx` | PesananView | PesananController | Pesanan, PesananItem |
| Profil & alamat | `/profil` | ProfilView | ProfilController | User, Alamat |
| Admin dashboard | `/admin` | InventarisView | InventarisController | Produk, Mutasi |
| Admin inventaris | `/admin/inventaris` | InventarisView | InventarisController | Produk, Mutasi |
| Admin paket | `/admin/paket` | InventarisView | InventarisController | Paket, Produk |
| Admin barang keluar | `/admin/barang-keluar` | InventarisView | InventarisController | BarangNonPenjualan, Mutasi |
| Admin pesanan | `/admin/pesanan` | PesananPengirimanView | PesananPengirimanController | Pesanan |
| Admin laporan | `/admin/laporan` | LaporanProdukView | LaporanProdukController | Mutasi, Produk |

**Guard akses (wajib di setiap route):**

```
Guest          → hanya /, /katalog, /produk/:id, /masuk, /daftar, /lupa*
Pembeli        → semua route pembeli; /admin/* DITOLAK
Administrator  → hanya /admin/*; route pembeli DITOLAK (kecuali /masuk)
```

❓ **PERLU KONFIRMASI:** spesifikasi tidak menyebut halaman admin "Paket / Bundling" sebagai use case tersendiri, padahal class diagram (melalui `PaketEntity`) dan implementasi HTML memilikinya. Tetap dipertahankan sebagai sub-fitur Inventaris.

---

## 5. Model data relasional (target implementasi)

Entity di class diagram masih berbentuk objek. Untuk coding, normalisasi jadi tabel:

```sql
users            (id PK, nama, email UNIQUE, no_hp, password_hash, role ENUM('pembeli','admin'),
                   usia_terverifikasi BOOL, created_at)
sessions         (id PK, user_id FK, mulai_at, kedaluwarsa_at, aktif BOOL)
otps             (id PK, user_id FK, kode VARCHAR(6), dibuat_at, kedaluwarsa_at, sudah_dipakai BOOL)
alamat           (id PK, user_id FK, label, alamat_lengkap, kota, kode_pos, is_utama BOOL)
produk           (id PK, nama, kategori ENUM('Tembakau','Papir','Filter','Aksesori','Paket'),
                   deskripsi, harga_satuan, stok, status ENUM('aktif','nonaktif'), foto_path)
produk_varian     (id PK, produk_id FK, berat, rasa, harga, stok)        -- ⚠️ D3
paket            (id PK, nama, harga_paket, aktif)
paket_item       (id PK, paket_id FK, produk_id FK, qty)
keranjang        (id PK, user_id FK, created_at)
keranjang_item   (id PK, keranjang_id FK, produk_id FK, varian_id FK NULL, qty)
pesanan          (id PK, kode UNIQUE, user_id FK, alamat_id FK, kurir, ongkir,
                   subtotal, total, status ENUM(...), batas_bayar_at,
                   nomor_resi, tanggal_resi, created_at)
pesanan_item     (id PK, pesanan_id FK, produk_id FK, nama_snapshot,
                   harga_snapshot, qty)
pembayaran       (id PK, pesanan_id FK, metode, kode_qris, nominal, status,
                   batas_waktu_at, dibayar_at)
mutasi_stok      (id PK, produk_id FK, jenis ENUM('masuk','keluar','penjualan'),
                   jumlah, tanggal, keterangan, pemasok)
barang_non_penjualan (id PK, produk_id FK, nama_barang, jumlah, kondisi,
                      alasan, tanggal)
```

### Relasi & kardinalitas (dari class diagram)

```
User 1 ── 0..* Alamat
User 1 ── 1    Keranjang
User 1 ── 0..* Pesanan
User 1 ── 0..* Session
User 1 ── 0..* Otp
Keranjang 1 ── 0..* KeranjangItem
Pesanan 1 ── 1..* PesananItem
Pesanan 1 ── 1    Pembayaran
Produk 1 ── 0..* MutasiStok
Produk 1 ── 0..* PesananItem
Paket 1 ── 1..* PaketItem ── 1 Produk
```

> ⚠️ **KEPUTUSAN D3:** `ProdukEntity.varianBerat` & `varianRasa` berupa **string tunggal** — artinya satu produk hanya bisa punya satu kombinasi varian. Ini tidak mungkin, karena satu produk Tembakau harus punya 50g/100g × Original/Menthol. **Solusi: tabel `produk_varian`** (harga & stok per kombinasi). Kalau dosen mensyaratkan persis seperti class diagram, gunakan JSON `varian: [{berat, rasa, harga, stok}]` di kolom produk — secara logika sama, tanpa tabel baru.

---

## 6. State machine

### 6.1 Status pesanan

Dari spesifikasi & skenario, daftar status yang **sah**: `Menunggu Pembayaran`, `Diproses`, `Dalam Pengiriman`, `Selesai`, `Dibatalkan`.

```
[BUAT PESANAN] ──► Menunggu Pembayaran
        │                    │
        │  bayar QRIS        │ 15 menit tanpa bayar (auto) / dibatalkan admin
        ▼                    ▼
    Diproses ◄────── Dibatalkan  (final)
        │
        │ admin input resi (wajib)
        ▼
 Dalam Pengiriman
        │
        │ pembeli konfirmasi  ── atau 7 hari sejak resi (auto)
        ▼
     Selesai  (final)
```

Aturan transisi:

| Dari | Ke | Siapa | Syarat |
|------|----|-------|--------|
| — | Menunggu Pembayaran | Sistem | checkout berhasil |
| Menunggu Pembayaran | Diproses | Sistem | pembayaran QRIS terkonfirmasi |
| Menunggu Pembayaran | Dibatalkan | Sistem | lewat **15 menit** |
| Menunggu Pembayaran | Dibatalkan | Admin | opsional ❓ |
| Diproses | Dalam Pengiriman | Admin | **nomor resi wajib diisi** |
| Dalam Pengiriman | Selesai | Pembeli | konfirmasi terima |
| Dalam Pengiriman | Selesai | Sistem | **7 hari** sejak `tanggal_resi` |
| Selesai / Dibatalkan | — | — | final, tidak bisa diubah |

> ⚠️ **KEPUTUSAN D4:** implementasi HTML hanya punya **4 status** (tanpa `Dibatalkan`) dan **tidak ada** auto-cancel. Spesifikasi (filter admin) menyebut `Dibatalkan`, dan aturan 15 menit menyebut "dibatalkan otomatis". **Tambahkan status `Dibatalkan` + job auto-cancel.**

### 6.2 Status pembayaran

`Menunggu` → `Lunas` | `Kedaluwarsa` | `Gagal`

### 6.3 Status produk

`Tersedia` (stok > 5) · `Stok Menipis` (1–5) · `Stok Habis` (0) · `Tidak Aktif` (nonaktif manual)

> ⚠️ **KEPUTUSAN D5:** ambang "menipis ≤ 5" hanya ada di implementasi (🔧 IMPL), tidak di dokumen. Tetap dipakai karena dibutuhkan label di UI. Ambang bisa dijadikan konstanta konfigurasi.

---

## 7. Use case — rincian siap implementasi

Ringkasan tiap use case (14). Format: **Aktor · Pre · Alur · Exception · Post · Aturan**.

### UC-01 Registrasi Akun
- **Aktor:** Guest · **Boundary:** RegistrasiView
- **Pre:** belum login; email belum terdaftar; usia ≥ 21
- **Alur:** form (nama, email, no HP, password, alamat lengkap, checkbox 21+) → submit → validasi (kelengkapan, format email, checkbox usia, keunikan email) → simpan user + alamat awal → pesan sukses → arahkan ke Login
- **Exception:** E1 data tidak lengkap / format email salah / email terdaftar → `"Data tidak lengkap atau email sudah terdaftar."` + `"Format email tidak valid"` · E2 checkbox 21+ tidak dicentang → `"Anda harus berusia 21 tahun ke atas untuk mendaftar."` · E3 sudah punya akun → arahkan Login
- **Post:** akun pembeli + alamat awal tersimpan
- **Aturan:** password ≥ 8; checkbox 21+ **mandatory**; email unik

### UC-02 Login
- **Aktor:** Pembeli, Administrator · **Boundary:** LoginView
- **Alur:** form → submit → verifikasi kredensial → identifikasi role → aktifkan sesi → arahkan ke dashboard sesuai role
- **Exception:** E1 kredensial salah → `"Email/Username atau Password tidak sesuai"`
- **Post:** token sesi aktif
- **Aturan:** sesi idle **60 menit** → sesi dihancurkan, paksa ke Login

### UC-03 Lupa Password & Verifikasi OTP
- **Aktor:** Pembeli, Administrator · **Boundary:** LupaPasswordView
- **Alur:** input email → cek terdaftar → generate & kirim OTP → input OTP → verifikasi → form password baru → simpan
- **Exception:** E1 OTP salah/kadaluarsa → `"Kode OTP salah atau telah kadaluarsa"` → opsi Kirim Ulang
- **Post:** password terbarui
- **Aturan:** OTP berlaku **3 menit**; password baru **wajib berbeda** dari yang lama

### UC-04 Mengelola Profil & Alamat
- **Aktor:** Pembeli · **Boundary:** ProfilView
- **Alur:** buka Profil Saya (tab Profil / Alamat / Pesanan) → ubah nama & no HP, atau ubah/tambah/hapus alamat → simpan → validasi → langsung tersimpan & header ter-update
- **Alternative:** A1 hapus alamat (dengan pop-up konfirmasi) · A2 tab Pesanan Saya → jalankan UC-07 · A3 tambah alamat baru (+ opsi jadikan utama) · A4 ubah data profil
- **Exception:** E1 kolom wajib kosong → peringatan · E2 hapus alamat utama tunggal → **ditolak**
- **Aturan:** alamat utama tidak boleh dihapus jika tidak ada alamat lain

### UC-05 Melihat Katalog Produk
- **Aktor:** Guest, Pembeli · **Boundary:** KatalogView
- **Alur:** buka katalog → ambil produk aktif → tampilkan (gambar, nama, kategori, harga, stok) → input kata kunci / filter kategori & harga → tampilkan hasil → pilih produk → detail
- **Exception:** E1 tidak ada hasil → `"Produk yang Anda cari tidak ditemukan"`
- **Aturan:** produk nonaktif **dan stok habis** tidak bisa dimasukkan keranjang

### UC-06 Mengelola Keranjang Belanja
- **Aktor:** Pembeli · **Boundary:** KeranjangView
- **Alur:** pilih varian + komponen tambahan + qty → **+ Keranjang** → validasi stok → simpan → badge header update → buka keranjang → tampil item, qty stepper, hapus, subtotal → **Lanjut ke Checkout**
- **Alternative:** A1 ubah qty · A2 hapus item · A3 lanjut belanja lalu tambah produk lain
- **Exception:** E1 guest menekan + Keranjang → alihkan ke Login · E2 keranjang kosong → `"Keranjang belanja Anda masih kosong"` + tombol Kembali Belanja · E3 qty melebihi stok → tahan di batas maksimum
- **Aturan:** item hanya masuk keranjang jika tombol ditekan eksplisit; barang yang habis di-checkout orang lain otomatis ditandai habis

### UC-07 Mengkonfirmasi Pesanan Diterima
- **Aktor:** Pembeli · **Boundary:** PesananView
- **Alur:** buka Pesanan Saya → daftar (kode, tanggal, total, status) → pilih pesanan → detail (item, resi, alamat, status) → tombol **Pesanan Diterima / Selesai** → dialog konfirmasi → status `Selesai`
- **Alternative:** A1 filter tab status (Semua, Menunggu Pembayaran, Diproses, Dalam Pengiriman, Selesai)
- **Exception:** E1 belum ada riwayat → `"Anda belum memiliki riwayat pesanan"` + tombol ke Katalog
- **Aturan:** auto-selesai **7 hari** sejak resi diinput

### UC-08 Mengelola Inventaris Produk
- **Aktor:** Administrator · **Boundary:** InventarisView
- **Alur:** buka inventaris → daftar produk + stok → pilih aksi (Tambah / Edit / Hapus / Restock) → isi form → simpan → validasi → update daftar + stok
  - Restock: tombol **Kelola Barang Masuk** → pilih produk, qty, tanggal, **nama pemasok** → Simpan
- **Exception:** E1 qty 0/minus atau kolom wajib kosong → `"Jumlah kuantitas barang masuk harus lebih dari 0 dan data wajib diisi"` · E2 gagal simpan DB → pesan error, input dipertahankan
- **Post:** stok bertambah, histori barang masuk tercatat
- **Aturan:** foto JPG/PNG ≤ 2 MB

### UC-09 Mengelola Barang Keluar Non-Penjualan
- **Aktor:** Administrator · **Boundary:** InventarisView
- **Alur:** buka menu → riwayat → **Tambah Pencatatan** → pilih produk, qty keluar, alasan (**wajib**) → Simpan → stok berkurang otomatis → mutasi tercatat
- **Exception:** E1 qty > stok atau alasan kosong → `"Jumlah pengeluaran melebihi stok yang tersedia atau alasan belum diisi"`
- **Aturan:** tidak boleh melebihi stok aktif

### UC-10 Mengelola Laporan Produk
- **Aktor:** Administrator · **Boundary:** LaporanProdukView
- **Alur:** buka Laporan → pilih jenis → pilih filter (rentang tanggal, kategori) → tampil tabel → **Cetak/Ekspor .xlsx** → file terunduh
- **Jenis laporan (4, sesuai SPEC):** Barang Masuk (Restock) · Penjualan Produk · Barang Keluar Non-Penjualan · Rekapitulasi Mutasi Stok Gabungan
- **Exception:** E1 tidak ada data → `"Data laporan tidak ditemukan untuk periode ini"` · E2 tanggal awal > tanggal akhir → tolak proses & cetak · E3 ekspor saat data kosong → **ditolak**
- **Aturan:** format ekspor `.xlsx`

> ⚠️ **KEPUTUSAN D6:** implementasi HTML menambah tab **"Omset Bulanan"** (5 tab) dan membuat ekspor **PDF** — sedangkan spesifikasi hanya 4 laporan dengan ekspor `.xlsx`. **Ikuti spesifikasi (4 tab, .xlsx)**; omset boleh dipertahankan **hanya jika** disetujui, dan harus ditambahkan ke dokumen.

### UC-11 Melihat Halaman Beranda
- **Aktor:** Guest, Pembeli · **Boundary:** BerandaView
- **Alur:** buka beranda → ambil data → tampilkan: (a) hero + tombol **Belanja Sekarang** & **Lihat Paket**; (b) **5 kartu kategori** (Tembakau, Papir, Filter, Aksesori, Paket); (c) **Pilihan Minggu Ini** dengan harga & stok real-time; (d) **Rekomendasi Paket** dengan rincian item & harga
- **Alternative:** A1 klik katalog/kategori/detail → UC-05 · A2 **+ Tambah** dari kartu → UC-06 (guest → Login)
- **Exception:** E1 gagal muat data → pesan + opsi refresh
- **Aturan:** stok 0 → label **Habis** dan tombol **+ Tambah dinonaktifkan**

### UC-12 Mengelola Pesanan dan Pengiriman
- **Aktor:** Administrator · **Boundary:** PesananPengirimanView
- **Alur:** buka Kelola Pesanan → daftar (kode, nama pembeli, kurir, status bayar QRIS, status kirim) → pilih pesanan **lunas & Diproses** → detail (item, alamat, kurir) → **Input Resi / Ubah Status** → isi resi → status `Dalam Pengiriman` → Simpan → validasi → notifikasi
- **Alternative:** A1 filter status (termasuk **Dibatalkan**) + cari kode pesanan
- **Exception:** E1 resi kosong → `"Nomor resi pengiriman wajib diisi"` · E2 pesanan belum lunas/kedaluwarsa → opsi input resi **dinonaktifkan**
- **Aturan:** status hanya boleh maju berurutan; `Selesai` hanya oleh Pembeli / auto 7 hari

> ⚠️ **KEPUTUSAN D7:** fitur ini **belum ada sama sekali** di implementasi HTML (tidak ada menu Kelola Pesanan). Wajib dibangun — ini use case bernomor UC-12 dan punya sequence sendiri.

### UC-13 Beli Sekarang
- **Aktor:** Pembeli · **Boundary:** ProdukDetailView / BeliSekarangView
- **Alur:** pilih varian + komponen + qty → **Beli Sekarang** → validasi stok → langsung ke Checkout **tanpa menyentuh keranjang**
- **Alternative:** A1 guest → alihkan Login dulu, lalu lanjut Checkout
- **Exception:** E1 stok habis/kurang → batal ke Checkout + pesan error
- **Aturan:** hanya **satu produk** per klik; tombol nonaktif saat stok 0

### UC-14 Checkout
- **Aktor:** Pembeli · **Boundary:** CheckoutView
- **Alur:** terima item (dari Keranjang atau Beli Sekarang) → tampil halaman (Alamat, Pengiriman, Pembayaran, Ringkasan) → tampil alamat utama → pilih kurir + QRIS → hitung total (subtotal + ongkir) → centang T&C → **Buat pesanan** → validasi stok akhir → simpan pesanan → **kosongkan keranjang** (jika dari keranjang) → tampil instruksi QRIS
- **Alternative:** A1 ubah alamat utama (hitung ulang ongkir) · A2 tambah alamat baru (set sebagai alamat transaksi) · A3 pilih alamat lain
- **Exception:** E1 T&C belum dicentang → tombol disabled · E2 alamat kosong/tidak lengkap → peringatan · E3 stok tidak cukup → error, minta sesuaikan qty
- **Post:** pesanan `Menunggu Pembayaran`; keranjang dikosongkan; instruksi QRIS tampil
- **Aturan:** batas bayar **15 menit**; barang yang habis dikunci dari alur bayar

---

## 8. Kontrak operasi (dari sequence diagram)

Tabel ini yang dipakai saat menulis service/controller.

| Operasi | Pemanggil | Parameter | Efek / balikan |
|---------|-----------|-----------|----------------|
| `tampilkanFormLogin()` | LoginView | — | render form |
| `loginAkun(email, password)` | LoginController | kredensial | `SessionEntity` + role |
| `validasiDurasiSesi60Menit(sessionID)` | LoginController | sessionID | Boolean |
| `tampilkanFormRegistrasi()` | RegistrasiView | — | render form |
| `submitRegistrasi(nama, email, hp, password, alamat, setuju21)` | RegistrasiView | data form | — |
| `validasiDanProsesRegistrasi(...)` | RegistrasiController | data | Boolean |
| `cekKeunikanEmail(email)` | RegistrasiController | email | Boolean |
| `cekKeunikanEmailDanSimpanAkun(...)` | RegistrasiController | data | userID |
| `simpanAkunBaru(...)` | RegistrasiController | data | userID |
| `validasiKonfirmasiUsia21(...)` | RegistrasiController | data | Boolean |
| `simpanAlamatPengirimanAwal(userID, alamat)` | AlamatEntity | userID, alamat | Boolean |
| `tampilkanSuksesDanArahkanLogin(statusAlamat)` | RegistrasiView | status | redirect |
| `kirimKodeOTP(email)` | LupaPasswordController | email | Boolean |
| `verifikasiKodeOTP(email, kode)` | LupaPasswordController | email, kode | Boolean |
| `validasiMasaBerlakuOTP3Menit(otpEntity)` | LupaPasswordController | otp | Boolean |
| `resetPassword(userID, passwordBaru)` | LupaPasswordController | userID, pw | Boolean |
| `muatDataBeranda()` | BerandaController | — | Object (hero, kategori, pilihan, paket) |
| `ambilPilihanMingguIni()` / `ambilRekomendasiPaket()` | BerandaController | — | List |
| `ambilKatalogProduk(kataKunci, kategori)` | KatalogController | filter | List |
| `ambilDetailProduk(produkID)` | KatalogController | produkID | ProdukEntity |
| `ambilKeranjangAktif(userID)` | KeranjangController | userID | KeranjangEntity |
| `tambahItemKeranjang(userID, produkID, varian, opsi, jumlah)` | KeranjangController | item | KeranjangEntity |
| `ubahJumlahItem(itemID, jumlahBaru)` | KeranjangController | item, qty | KeranjangEntity |
| `hapusItemKeranjang(itemID)` | KeranjangController | item | KeranjangEntity |
| `hitungSubtotalKeranjang(keranjang)` | KeranjangController | keranjang | Double |
| `inisiasiCheckout(userID, items)` | CheckoutController | user, items | Object |
| `hitungOngkirKurir(kurir, alamat, beratTotal)` | CheckoutController | kurir, alamat | Double |
| `buatPesananDanTagihanQRIS(dataCheckout, setujuT&C)` | CheckoutController | data | PembayaranEntity |
| `validasiBatasWaktuQRIS15Menit(pembayaranID)` | CheckoutController | id | Boolean |
| `cekRiwayatPesanan(userID)` | PesananController | userID | List |
| `ambilDetailPesanan(trxID)` | PesananController | trx | PesananEntity |
| `konfirmasiPesananDiterima(trxID)` | PesananController | trx | Boolean |
| `ambilProfilPengguna(userID)` | ProfilController | userID | UserEntity |
| `perbaruiProfilPengguna(userID, data)` | ProfilController | userID, data | Boolean |
| `kelolaDaftarAlamat(userID, aksi, data)` | ProfilController | userID, aksi | List |
| `aturAlamatUtama(userID, alamatID)` | ProfilController | userID, alamatID | Boolean |
| `tambahProdukBaru(data)` | InventarisController | data | ProdukEntity |
| `perbaruiProduk(produkID, data)` | InventarisController | id, data | Boolean |
| `hapusProduk(produkID)` | InventarisController | id | Boolean |
| `catatStokMasuk(produkID, qty, tanggal, pemasok)` | InventarisController | data | Boolean |
| `kelolaBarangNonPenjualan(aksi, data)` | InventarisController | aksi | BarangNonPenjualanEntity |
| `catatMutasiStok(data)` | MutasiStokEntity | data | void |
| `ambilRiwayatMutasi(produkID, dari, sampai)` | MutasiStokEntity | filter | List |
| `generateLaporanProduk(jenis, dari, sampai, kategori)` | LaporanProdukController | filter | List |
| `eksporLaporanExcel(data, format)` | LaporanProdukController | data, .xlsx | File |
| `ambilDaftarPesanan()` | PesananPengirimanController | — | List |
| `cariDanFilterPesanan(keyword, status)` | PesananPengirimanController | filter | List |
| `perbaruiResiDanStatusPengiriman(trxID, resi, status)` | PesananPengirimanController | data | Boolean |
| `tambahStok(qtyMasuk)` / `kurangiStok(qtyKeluar)` | ProdukEntity | qty | void / Boolean |

**Catatan penting dari sequence:** urutan nomor pesan di PDF tampil terbalik (dari nomor besar ke kecil) karena urutan lapisan gambar — bukan urutan logika. Alur yang benar adalah **dari nomor 1 ke terbesar** seperti pada §7.

---

## 9. Aturan bisnis final

| # | Aturan | Nilai / perilaku | Sumber |
|---|--------|------------------|--------|
| R1 | Registrasi wajib centang usia 21+ | mandatory | ✅ |
| R2 | Email unik | tolak duplikat | ✅ |
| R3 | Password minimal | 8 karakter | ✅ |
| R4 | Password disimpan | hash bcrypt/Argon2 | ✅ |
| R5 | OTP berlaku | 3 menit, sekali pakai | ✅ |
| R6 | Sesi idle | 60 menit | ✅ |
| R7 | Pembayaran | QRIS, batas 15 menit | ✅ |
| R8 | Kurir | J&T Reguler, JNE Reguler | ✅ |
| R9 | Nomor resi | wajib saat status → Dalam Pengiriman | ✅ |
| R10 | Status berjenjang | tidak boleh mundur | ✅ |
| R11 | Selesai hanya oleh pembeli | atau auto 7 hari | ✅ |
| R12 | Alamat utama tunggal tidak boleh dihapus | tolak aksi | ✅ |
| R13 | Produk nonaktif/habis | tidak bisa masuk keranjang | ✅ |
| R14 | Qty keranjang | maksimum = stok tersedia | ✅ |
| R15 | Checkout wajib centang T&C | tombol disabled jika belum | ✅ |
| R16 | Checkout kosongkan keranjang | hanya jika berasal dari keranjang | ✅ |
| R17 | Barang keluar | tidak boleh > stok, alasan wajib | ✅ |
| R18 | Barang masuk | qty > 0, pemasok wajib | ✅ |
| R19 | Ekspor laporan | .xlsx, ditolak jika data kosong | ✅ |
| R20 | Rentang tanggal laporan | tanggal awal ≤ tanggal akhir | ✅ |
| R21 | Foto produk | JPG/PNG ≤ 2 MB | ✅ |
| R22 | Admin tidak bisa berbelanja | tolak + pesan | 🔧 |
| R23 | Batas qty per baris | ~~min(20, stok)~~ → **stok** | ⚠️ D8 |
| R24 | Ongkos kirim | lihat §10 | ⚠️ D9 |
| R25 | Harga varian | lihat §10 | ❓ D10 |
| R26 | Ambang stok menipis | ≤ 5 unit | 🔧 |

> ⚠️ **KEPUTUSAN D8:** HTML membatasi qty maksimum 20 **selain** stok. Spesifikasi hanya menyebut batas stok. **Hapus batas 20** — batas tunggal = stok.

---

## 10. Ongkir, harga varian, dan data seed

### 10.1 Ongkos kirim

Dokumen (spesifikasi & skenario) hanya memberi **angka contoh** dan menyebut integrasi API ekspedisi. Angka yang muncul di skenario:

| Kasus | Ongkir | Total |
|-------|--------|-------|
| Alamat 28111 + J&T | Rp10.000 | Rp80.000 (subtotal 70.000) |
| Alamat 28111 + JNE | Rp12.000 | Rp82.000 (subtotal 70.000) |
| Alamat lain + J&T | Rp12.000 | — |

> ⚠️ **KEPUTUSAN D9:** pakai **tabel zona** sederhana, jangan tebak per alamat:
>
> | Zona | Kriteria | J&T | JNE |
> |------|----------|-----|-----|
> | A | kode pos `28111` (Pekanbaru) | Rp10.000 | Rp12.000 |
> | B | kode pos lain | Rp12.000 | Rp14.000 |
>
> Angka zona A **persis** seperti skenario. Zona B melanjutkan pola (+2.000 untuk JNE) dan ditandai sebagai asumsi sampai API ekspedisi terpasang.

### 10.2 Harga varian

> ❓ **PERLU KONFIRMASI D10 — ini ambiguitas paling berbahaya.**
>
> Fakta: skenario menyebut "Berat 100 gram … 2 pcs … subtotal **Rp70.000**" dan "Tembakau Linting Klasik Nusantara **Rp35.000**". Artinya **100 gram = Rp35.000 = harga dasar** (tidak ada multiplier). Tapi implementasi HTML memakai `harga_100g = harga × 2 − 5.000` (untuk produk Rp45.000 → Rp85.000).
>
> **Rekomendasi (paling aman):** simpan **harga eksplisit per varian** di `produk_varian`. Jangan pakai rumus. Kalau harus pakai rumus untuk demo, pakai yang **konsisten dengan skenario**:
>
> | Varian | Rumus |
> |--------|-------|
> | 50g | harga dasar |
> | 100g | harga dasar (sama, sesuai skenario) |
> | 150g | harga dasar + 50% |
>
> Wajib diputuskan sebelum menulis kode keranjang, karena ini memengaruhi subtotal.

### 10.3 Data seed yang disepakati

Skenario memakai nama produk yang **berbeda** dari implementasi HTML. Pilih satu set untuk demo:

| Skenario (dokumen) | Implementasi HTML | Keputusan |
|--------------------|-------------------|-----------|
| Tembakau Linting Klasik Nusantara — Rp35.000, stok 50 | Tembakau Racik Klasik — Rp42.000, stok 0 | ⚠️ D11: **pakai nama & harga skenario** saat demo, karena itu yang diuji dosen |
| Paket Bundling Pemula Tisman Bako | — | tambahkan |
| Paket Bundling Lengkap Tisman Bako (150 gram, Mild) | Paket Bundling Hemat Rp65.000 | ⚠️ D11 |
| Filter Karbon Premium (1 pack) | Filter Karbon (20 pcs) | samakan nama |
| Kotak Simpan Aksesori | — (Aksesori: Alat Linting Manual) | ⚠️ D11 |
| Pesanan TRX-2026001 — total **Rp82.000**, resi **JNE-998123456** | TRX-2026001 — total **Rp100.000**, resi **JNE-998123** | ⚠️ D12: **pakai versi skenario** |
| varian: 100g & 150g; rasa: Original & **Mild** | 50g/100g; Original & **Menthol** | ⚠️ D13: pakai **Original, Menthol, Mild** |

Akun demo (✅ dari skenario): `budi@gmail.com` / `Pembeli123` — Budi Santoso, 081234567890, Jalan Merdeka No. 12, Pekanbaru, 28111. Alamat tambahan: Jalan Sudirman No. 45.
Akun admin (🔧): `admin` / `Admin123` ❓ — perlu ditetapkan di dokumen.

---

## 11. Keputusan konflik (ringkasan)

| ID | Konflik | Keputusan |
|----|---------|-----------|
| **D1** | `ProdukDetailView`, `BeliSekarangView/Controller` ada di sequence, tidak di class diagram | **Tambahkan ke class diagram** |
| **D2** | `PaketEntity` & item pesanan tidak ada di class diagram | **Tambahkan `PaketEntity` + `PesananItemEntity`** |
| **D3** | `varianBerat`/`varianRasa` string tunggal di entity | **Normalisasi ke `produk_varian`** (atau JSON dalam kolom) |
| **D4** | Status `Dibatalkan` & auto-cancel 15 menit tidak ada di HTML | **Tambahkan 5 status + job auto-cancel** |
| **D5** | Ambang "stok menipis" tidak ada di dokumen | Pakai **≤ 5 unit** (konstanta) |
| **D6** | Laporan: 4 tab (.xlsx) vs 5 tab (PDF+XLSX) | **Ikuti 4 tab, ekspor .xlsx** |
| **D7** | Menu "Kelola Pesanan" belum ada di HTML | **Wajib dibangun** (UC-12) |
| **D8** | Batas qty 20 vs batas stok | **Batasi hanya oleh stok** |
| **D9** | Ongkir tidak ditetapkan dokumen | **Tabel zona** (A: 10rb/12rb, B: 12rb/14rb) |
| **D10** | Harga varian tidak ada aturannya | ❓ **Putuskan tim** — rekomendasi harga eksplisit per varian |
| **D11** | Nama/harga produk beda antara skenario & HTML | **Pakai data skenario** untuk demo |
| **D12** | Data seed pesanan beda (82.000 vs 100.000) | **Pakai data skenario** |
| **D13** | Daftar rasa: Menthol vs Mild | **Pakai Original, Menthol, Mild** |
| **D14** | Kode OTP demo & akun admin tidak ada di dokumen | Tetapkan di dokumen: OTP `123456`, admin `admin/Admin123` |
| **D15** | Sequence: urutan nomor pesan tampil terbalik | Bukan konflik desain — **baca dari nomor 1 ke besar** |

---

## 12. Kesenjangan implementasi HTML yang harus diperbaiki

Implementasi `Tisman Bako#Final.html` sudah bagus sebagai referensi UI, tapi untuk memenuhi spesifikasi perlu ditambah/diperbaiki:

| # | Kesenjangan | Aksi |
|---|-------------|------|
| 1 | **Tidak ada menu Kelola Pesanan admin** | bangun `PesananPengirimanView` + input resi (D7) |
| 2 | **Ekspor laporan cuma simulasi** | hasilkan `.xlsx` sungguhan (D6) |
| 3 | **Password plaintext** | hash bcrypt/Argon2 |
| 4 | **Status tanpa `Dibatalkan`, tidak ada auto-cancel** | tambah (D4) |
| 5 | **Tidak ada auto-selesai 7 hari** | tambah job/kolom `tanggal_resi` |
| 6 | **State hilang saat refresh** (tanpa persistensi) | pindah ke DB/penyimpanan |
| 7 | **Validasi foto 2 MB tidak ada** | tambah |
| 8 | **Alamat hasil registrasi belum lengkap** (kota/pos kosong) → checkout terblokir | lengkapi field kota & kode pos di form registrasi, atau arahkan ke Profil |
| 9 | **Hapus alamat utama tunggal belum dicegah** | tambah guard (R12) |
| 10 | **Batas qty 20 mengarang** | hapus (D8) |
| 11 | **Ongkir & varian belum sesuai dokumen** | sesuaikan (D9, D10) |

---

## 13. Rencana implementasi bertahap

Urutan yang saya sarankan supaya tiap tahap bisa diuji sendiri.

### Fase 0 — Fondasi (0.5 hari)
- Siapkan repo, struktur folder `boundary/ control/ entity/`, koneksi DB, migrasi tabel §5
- Seed data §10.3
- Router + guard peran (§4)

### Fase 1 — Auth (1 hari)
- UC-01 registrasi (validasi + 21+) · UC-02 login (hash, sesi 60 menit) · UC-03 OTP 3 menit
- **Uji:** daftar → login → logout; email duplikat; OTP salah

### Fase 2 — Katalog & beranda (1 hari)
- UC-05 katalog (search, filter, kategori, stok habis) · UC-11 beranda (5 kategori, pilihan, paket)
- **Uji:** produk nonaktif tidak muncul; stok 0 tombol + Tambah mati

### Fase 3 — Keranjang & beli sekarang (1 hari)
- UC-06 keranjang (tambah, qty, hapus, badge) · UC-13 beli sekarang
- **Uji:** guest diarahkan login; qty ditahan di stok; beli sekarang tidak mengubah keranjang

### Fase 4 — Checkout & pembayaran (1.5 hari)
- UC-14 checkout (alamat, kurir, ongkir zona, T&C, stok akhir) · QRIS + countdown 15 menit + auto-cancel
- **Uji:** T&C mati → tombol disabled; alamat tidak lengkap → peringatan; total = subtotal + ongkir

### Fase 5 — Pesanan pembeli (1 hari)
- UC-07 riwayat, detail, filter status, konfirmasi terima, auto-selesai 7 hari
- **Uji:** status tidak bisa mundur; selesai mengunci tombol

### Fase 6 — Admin inventaris & barang keluar (1.5 hari)
- UC-08 CRUD produk + restock + foto 2 MB · UC-09 barang keluar + mutasi
- **Uji:** qty 0 ditolak; keluar > stok ditolak; stok konsisten dengan mutasi

### Fase 7 — Admin pesanan & laporan (1.5 hari)
- UC-12 kelola pesanan + input resi (resi wajib, pesanan belum lunas diblokir)
- UC-10 laporan 4 jenis + filter tanggal + ekspor `.xlsx`
- **Uji:** resi kosong ditolak; ekspor data kosong ditolak; tanggal terbalik ditolak

**Total estimasi: ~9 hari kerja** untuk satu orang.

---

## 14. Definition of Done

Sebuah use case selesai jika:

- [ ] Alur basic jalan tanpa error
- [ ] Semua **exception flow** di §7 menghasilkan pesan **persis** seperti teks spesifikasi
- [ ] Guard peran bekerja (guest/pembeli/admin)
- [ ] Data tersimpan permanen (bukan state memori)
- [ ] Angka mengikuti §9 & §10 (bukan tebakan)
- [ ] Tidak ada tombol mati / halaman tanpa rute

### Daftar uji wajib (regresi)

| # | Uji | Ekspektasi |
|---|-----|------------|
| T1 | Daftar tanpa centang 21+ | pesan "Anda harus berusia 21 tahun ke atas…" |
| T2 | Daftar email duplikat | pesan "Data tidak lengkap atau email sudah terdaftar." |
| T3 | Login password salah | "Email/Username atau Password tidak sesuai" |
| T4 | OTP lewat 3 menit | "Kode OTP salah atau telah kadaluarsa" |
| T5 | Guest klik + Keranjang | dialihkan ke Login |
| T6 | Qty 60 dari stok 50 | ditahan di 50 |
| T7 | Checkout tanpa T&C | tombol disabled |
| T8 | Checkout stok berkurang di tengah | error stok, tidak jadi |
| T9 | Bayar > 15 menit | status Dibatalkan |
| T10 | Admin ubah status tanpa resi | "Nomor resi pengiriman wajib diisi" |
| T11 | Barang keluar > stok | "Jumlah pengeluaran melebihi stok…" |
| T12 | Barang masuk qty 0 | "Jumlah kuantitas barang masuk harus lebih dari 0…" |
| T13 | Laporan tanggal terbalik | tolak proses |
| T14 | Ekspor laporan data kosong | ditolak |
| T15 | Hapus alamat utama tunggal | ditolak |
| T16 | Admin buka halaman pembeli | ditolak/diarahkan |

---

## 15. Lampiran — ringkasan tiap dokumen sumber

| Dokumen | Isi | Dipakai untuk |
|---------|-----|---------------|
| `diagram.pdf` | Use case diagram: 3 aktor, 13–14 use case, relasi include/extend | Peta use case (§7) |
| `spesifikasi revisi final.pdf` | 14 use case lengkap: pre-condition, basic/alternative/exception flow, post, rule, constraint | Sumber utama aturan (§7, §9) |
| `Skenario_Use_Case_Tisman_Bako_Final final.pdf` | Skenario naratif dengan **data contoh konkret** (produk, harga, resi, alamat) | Data seed (§10.3), teks pesan error |
| `class diagram final.pdf` | 12 boundary, 12 control, 10 entity + atribut & method + kardinalitas | Arsitektur & model data (§3, §5) |
| `sequence urutan urutan.pdf` | ~40 diagram sequence (basic + alternatif + exception) per use case | Kontrak operasi (§8) |
| `Tisman Bako#Final.html` | Implementasi UI lengkap sebagai referensi | Pembanding & daftar kesenjangan (§12) |

> Teks hasil ekstraksi kelima PDF tersimpan di `D:\DeepSeek workspace\_pdftext\` bila ingin dicek ulang.
