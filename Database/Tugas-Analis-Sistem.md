# Tugas Analis Sistem — Penyesuaian Diagram Tisman Bako

**Tanggal:** 16 Desember 2026
**Status:** SQL final sudah dijalankan di Supabase (skema awal + patch-skema + patch-2-opsi-tambahan + patch-3-rls).
**Tujuan:** menyelaraskan seluruh diagram (Class, Use Case, Sequence, State Machine, ERD/model data) dan teks spesifikasi dengan **skema database final** dan UI final.

---

## 0. Ringkasan pekerjaan

| Diagram | Yang harus dikerjakan |
|---|---|
| **Class Diagram** | Tambah **6 entity baru**, tambah atribut pada **7 entity lama**, lengkapi atribut `ItemKeranjangEntity` & `ItemPesananEntity`, tambah **13 relasi baru** |
| **Use Case Diagram** | Tambah use case **`Mengelola Paket / Bundling`** (wajib) + 2 use case opsional; perbaiki teks status pembayaran & status pesanan |
| **Sequence Diagram** | Tambah alur admin paket; simpan `varianID`, `opsiTambahan`, `dicatatOleh`; snapshot opsi saat checkout; auto-cancel QRIS; cek riwayat password |
| **State Machine** | Tambah status **`Dibatalkan`** + auto-cancel 15 menit; status pembayaran memakai **`Berhasil`** (bukan `Lunas`/`Gagal`) |
| **Model Data / ERD** | Tambah 6 tabel + kolom-kolom baru |

**Acuan utama:**
- `Database/schema_tisman_bako_final.sql` (skema awal temanmu — 12 tabel)
- `Database/patch-skema.sql` (tabel/kolom tambahan 1)
- `Database/patch-2-opsi-tambahan.sql` (opsi tambahan)
- `Database/patch-3-rls.sql` (hanya keamanan; tidak mengubah model)
- `Database/seed-data.sql` (seed minimal; tidak mengubah model)
- `Database/Catatan-Perubahan-Diagram.md` (versi lengkap catatan ini)

---

## 1. Class Diagram

### 1.1 WAJIB — tambahkan 6 entity baru

| Entity | Atribut | Relasi |
|---|---|---|
| **ProdukVarianEntity** | `varianID` (PK), `produkID` (FK), `berat`, `rasa`, `beratGram`, `harga`, `stok`, `isAktif` | ProdukEntity 1 ── 0..* ProdukVarianEntity |
| **PaketEntity** | `paketID` (PK), `produkID` (FK, unik), `namaPaket`, `deskripsi`, `hargaPaket`, `fotoPaket`, `isAktif`, `tampilDiBeranda`, `createdAt` | PaketEntity 1 ── 1 ProdukEntity • PaketEntity 1 ── 1..* PaketItemEntity |
| **PaketItemEntity** | `paketItemID` (PK), `paketID` (FK), `produkID` (FK), `jumlah` | PaketItemEntity * ── 1 ProdukEntity |
| **RiwayatPasswordEntity** | `riwayatID` (PK), `userID` (FK), `passwordHash`, `digantiPada` | UserEntity 1 ── 0..* RiwayatPasswordEntity |
| **OpsiKeranjangEntity** | `opsiKeranjangID` (PK), `itemKeranjangID` (FK), `produkID` (FK), `jumlah` | ItemKeranjangEntity 1 ── 0..* OpsiKeranjangEntity • OpsiKeranjangEntity * ── 1 ProdukEntity |
| **OpsiPesananEntity** | `opsiPesananID` (PK), `itemPesananID` (FK), `produkID` (FK), `namaProduk` (snapshot), `hargaSatuan` (snapshot), `jumlah` | ItemPesananEntity 1 ── 0..* OpsiPesananEntity • OpsiPesananEntity * ── 1 ProdukEntity |

> **Catatan penting untuk paket:** setiap paket tetap punya **satu baris `ProdukEntity` berkategori `Paket`** (inilah yang dipakai katalog, keranjang, dan pesanan), lalu rincian isi paket disimpan di `PaketEntity` + `PaketItemEntity`. Tulis catatan ini di dekat `PaketEntity`.

### 1.2 WAJIB — tambahkan atribut pada entity lama

| Entity | Tambah atribut |
|---|---|
| ProdukEntity | `ukuran`, `beratGram` |
| ItemKeranjangEntity | `varianID` |
| ItemPesananEntity | `varianID` |
| PesananEntity | *(bukan atribut baru)* nilai `statusPesanan` ditambah **`'Dibatalkan'`** |
| MutasiStokEntity | `dicatatOleh` |
| BarangNonPenjualanEntity | `produkID`, `dicatatOleh` |
| UserEntity | `fotoProfil` |
| PaketEntity | `produkID` (sudah tercantum di 1.1) |

### 1.3 WAJIB — lengkapi atribut entity item (sudah ada di SQL sejak awal)

| Entity | Sudah digambar | Harus ditambahkan |
|---|---|---|
| ItemKeranjangEntity | `itemKeranjangID`, `keranjangID`, `produkID`, `jumlah` | `varianBerat`, `varianRasa`, `varianID` |
| ItemPesananEntity | `itemPesananID`, `transaksiID`, `produkID`, `jumlah`, `hargaSatuan` | `namaProduk`, `varianBerat`, `varianRasa`, `varianID` |

### 1.4 WAJIB — tambahkan relasi & multiplicity baru

```
ProdukEntity 1 ── 0..* ProdukVarianEntity
PaketEntity 1 ── 1 ProdukEntity            (baris produk berkategori 'Paket')
PaketEntity 1 ── 1..* PaketItemEntity
PaketItemEntity * ── 1 ProdukEntity
UserEntity 1 ── 0..* RiwayatPasswordEntity
ItemKeranjangEntity 1 ── 0..* OpsiKeranjangEntity
ItemPesananEntity 1 ── 0..* OpsiPesananEntity
OpsiKeranjangEntity * ── 1 ProdukEntity
OpsiPesananEntity * ── 1 ProdukEntity
ItemKeranjangEntity * ── 0..1 ProdukVarianEntity
ItemPesananEntity * ── 0..1 ProdukVarianEntity
BarangNonPenjualanEntity * ── 0..1 ProdukEntity   (boleh NULL)
MutasiStokEntity * ── 0..1 UserEntity             (dicatatOleh, boleh NULL)
```

### 1.5 OPSIONAL — operasi/metode yang bisa ditambahkan

- ProdukEntity: `kurangiStokVarian(varianID, qty)`, `tambahStokVarian(varianID, qty)` (sejajar `kurangiStok`/`tambahStok`).
- KeranjangEntity: `tambahItem` menerima `varian` dan `opsiTambahan`.
- UserEntity: `cekRiwayatPassword(passwordBaru)`.
- PesananEntity: `batalkanOtomatis()`.

### 1.6 Atribut yang SUDAH ada di diagram.md dan tidak perlu diubah

`diagram.md` versi 16 Des sudah memuat: `role`, `username`, `namaPenerima`, `nomorHpPenerima`, `fotoProduk`, `isAktif`, `ongkosKirim`, `tanggalResiDiinput`, `waktuBayar`, `namaPemasok`, serta entity `ItemKeranjangEntity` dan `ItemPesananEntity`. Jangan digandakan.

---

## 2. Use Case Diagram

### 2.1 WAJIB

- **Tambahkan use case `Mengelola Paket / Bundling`**, aktor **Administrator**, dengan relasi `<<Include>>` ke **Login** (atau extend dari `Mengelola Inventaris Produk`).
  Alasan: menu admin `/admin/paket` ada di UI, Beranda memuat "Rekomendasi Paket", dan use case Beli Sekarang memakai "Paket Bundling Lengkap" — tetapi daftar 14 use case belum memuat pengelolaannya.

### 2.2 OPSIONAL

- `Melihat Detail Paket` — aktor Guest dan Pembeli, `<<Extend>>` ke `Melihat Halaman Beranda` (ada halaman `/paket/:id`).
- `Profil Administrator` — aktor Administrator (ada di Figma, belum di diagram).

### 2.3 Perbaikan teks use case

- **Mengelola Pesanan dan Pengiriman (bagian L):**
  - Daftar status di A1 sudah benar: `Menunggu Pembayaran`, `Diproses`, `Dalam Pengiriman`, `Selesai`, `Dibatalkan`.
  - **Rule "Urutan Status Berjenjang"** masih menulis 4 status tanpa `Dibatalkan` → tambahkan: `... -> Selesai / Dibatalkan (final)`.
  - **E2 "Status Pembayaran Belum Lunas"**: nilai status pembayaran yang baku adalah **`Menunggu`, `Berhasil`, `Kedaluwarsa`** — ganti kata `Lunas`/`Belum Lunas` agar tidak disangka nilai enum; tulis misalnya "pembayaran berstatus `Menunggu` atau `Kedaluwarsa`".
- **Mengelola Keranjang Belanja** dan **Beli Sekarang**: sudah menyebut varian + komponen opsional — tidak perlu diubah; pastikan akhirnya menyebut `OpsiKeranjangEntity` / `OpsiPesananEntity`.
- **Mengelola Profil**: sudah sesuai; alamat & foto profil tidak berubah.

---

## 3. Sequence Diagram

| Alur / halaman | Yang harus ditambahkan atau diubah |
|---|---|
| **Admin — kelola paket** (alur baru) | Tampilkan daftar paket → buat/ubah/hapus paket → pesan ke `ProdukEntity` (kategori 'Paket') → `PaketEntity` → `PaketItemEntity`; unggah foto paket |
| **Beranda** | Pesan `ambilRekomendasiPaket()` → `PaketEntity` (paket tampil di beranda = `tampilDiBeranda = true`) |
| **Beranda / Katalog → tambah ke keranjang** | `klikTambahKeranjang(idProduk, varian, opsiTambahan, jumlah)` → simpan `ItemKeranjangEntity` (varianBerat/rasa/varianID) + `OpsiKeranjangEntity` |
| **Keranjang** | Tampilkan opsi per item; ubah/hapus item juga menghapus opsinya (cascade) |
| **Beli Sekarang** | Item + varian + `opsiTambahan` diteruskan ke Checkout tanpa mengubah keranjang |
| **Checkout** | Validasi stok item varian & opsi; simpan `PesananEntity`, `ItemPesananEntity` (+`varianID`), `OpsiPesananEntity` (nama & harga snapshot), `PembayaranEntity`; total = subtotal item + subtotal opsi + ongkos kirim; kosongkan keranjang **hanya** jika berasal dari keranjang |
| **Pembayaran berhasil** | Pembayaran → `Berhasil` + `waktuBayar`; Pesanan → `Diproses`; potong stok item, stok varian, stok opsi; tulis `MutasiStokEntity` jenis `Penjualan` |
| **Auto-cancel 15 menit** | Job/squence `validasiBatasWaktuQRIS15Menit()` → Pembayaran `Kedaluwarsa`, Pesanan `Dibatalkan` |
| **Admin — kelola pesanan** | Input resi (status → `Dalam Pengiriman`) dan tolak input resi bila status pembayaran bukan `Berhasil` |
| **Barang masuk / barang keluar** | Tambahkan simpan `dicatatOleh = userID Administrator` di `MutasiStokEntity` |
| **Lupa password** | Tambahkan cek "password baru ≠ semua hash di `RiwayatPasswordEntity`" lalu simpan hash baru ke riwayat |
| **Profil — foto profil** | Tambahkan `fotoProfil` (opsional) |

---

## 4. State Machine / Activity

- **Status pesanan:** tambahkan **`Dibatalkan`** dan transisi:
  - `Menunggu Pembayaran → Dibatalkan` oleh sistem setelah **15 menit** tanpa pembayaran (atau oleh admin).
  - `Selesai` dan `Dibatalkan` bersifat final.
- **Status pembayaran:** `Menunggu → Berhasil | Kedaluwarsa`. **Gunakan `Berhasil`** (keputusan 16 Des 2026), bukan `Lunas`, dan tidak ada `Gagal`.
- **Status produk:** tetap `Tersedia` / `Stok Menipis` / `Stok Habis` / `Tidak Aktif` (turunan stok, ambang ≤ 5).
- **Stok varian:** untuk produk bervarian, acuan stok per `ProdukVarianEntity`.
- **Stok paket:** dihitung `MIN(FLOOR(stok komponen ÷ jumlah))`; tidak disimpan sebagai kolom.
- **Role:** nilai DB `Pembeli` / `Administrator`.

---

## 5. Model Data / ERD

Tambahkan tabel:

```
produk_varian    (varian_id PK, produk_id FK, berat, rasa, berat_gram, harga, stok, is_aktif)
paket            (paket_id PK, produk_id FK UNIQUE, nama_paket, deskripsi, harga_paket,
                  foto_paket, is_aktif, tampil_di_beranda, created_at)
paket_item       (paket_item_id PK, paket_id FK, produk_id FK, jumlah)
riwayat_password (riwayat_id PK, user_id FK, password_hash, diganti_pada)
opsi_keranjang   (opsi_keranjang_id PK, item_keranjang_id FK, produk_id FK, jumlah)
opsi_pesanan     (opsi_pesanan_id PK, item_pesanan_id FK, produk_id FK,
                  nama_produk, harga_satuan, jumlah)
```

Tambahkan kolom:

```
produk               + ukuran, berat_gram
keranjang_item       + varian_berat, varian_rasa, varian_id
pesanan_item         + nama_produk, varian_berat, varian_rasa, varian_id
pesanan              status_pesanan + 'Dibatalkan'
mutasi_stok          + dicatat_oleh
barang_non_penjualan + produk_id, dicatat_oleh
users                + foto_profil
```

---

## 6. Ketidaksesuaian pada diagram.md yang perlu diperbaiki

1. **Sequence Beranda** memakai partisipan `PaketEntity`, tetapi **Class Diagram** belum memuat `PaketEntity` → tambahkan (bagian 1.1).
2. **Daftar use case 14** belum memuat `Mengelola Paket / Bundling` padahal UI admin & use case Beranda/Beli Sekarang menyebut paket → tambahkan.
3. **Atribut `ItemKeranjangEntity` / `ItemPesananEntity`** di class diagram belum memuat `varianBerat`, `varianRasa`, `namaProduk`, `varianID` (SQL sudah punya).
4. **Status pembayaran**: use case L menyebut "Status Pembayaran Belum Lunas … Menunggu Pembayaran atau Kedaluwarsa"; selaraskan menjadi nilai baku `Menunggu` / `Berhasil` / `Kedaluwarsa`. Status `Menunggu Pembayaran` adalah status **pesanan**, bukan status pembayaran.
5. **Rule status berjenjang (use case L)** belum memasukkan `Dibatalkan`; A1 sudah memasukkannya.
6. **`BarangNonPenjualanEntity`** di class diagram belum punya `produkID` & `dicatatOleh`; use case Barang Keluar menyebut "pilih produk".

---

## 7. Checklist penerimaan

- [ ] Class Diagram memuat **18 entity**: 12 entity lama + `ProdukVarianEntity`, `PaketEntity`, `PaketItemEntity`, `RiwayatPasswordEntity`, `OpsiKeranjangEntity`, `OpsiPesananEntity`.
- [ ] Semua atribut pada bagian 1.2 dan 1.3 sudah tergambar.
- [ ] Semua relasi pada bagian 1.4 sudah tergambar dengan multiplicity.
- [ ] Use Case Diagram memuat `Mengelola Paket / Bundling` (aktor Administrator, include Login).
- [ ] Teks use case L sudah memakai nilai status pembayaran baku (`Berhasil`, `Kedaluwarsa`) dan status pesanan 5 nilai termasuk `Dibatalkan`.
- [ ] Sequence diagram memuat alur admin paket serta penyimpanan `varianID`, `opsiTambahan`, `dicatatOleh`, snapshot opsi, auto-cancel 15 menit, dan cek riwayat password.
- [ ] State machine memuat status `Dibatalkan` + transisi auto-cancel; status pembayaran `Berhasil`.
- [ ] Model data / ERD memuat 6 tabel & kolom pada bagian 5.

---

## 8. Lampiran — daftar tabel final (18)

| # | Tabel | Fungsi |
|---|---|---|
| 1 | `userentity` | akun (pembeli & administrator) |
| 2 | `sessionentity` | sesi login 60 menit |
| 3 | `otpentity` | OTP lupa password 3 menit |
| 4 | `alamatentity` | alamat pengiriman pembeli |
| 5 | `produkentity` | produk & paket (baris katalog) |
| 6 | `keranjangentity` | keranjang per pengguna |
| 7 | `itemkeranjangentity` | baris keranjang |
| 8 | `pesananentity` | transaksi pesanan |
| 9 | `itempesananentity` | baris pesanan (snapshot nama & harga) |
| 10 | `pembayaranentity` | pembayaran QRIS 15 menit |
| 11 | `barangnonpenjualanentity` | catatan barang keluar non-penjualan (opsional di UI) |
| 12 | `mutasistokentity` | riwayat mutasi stok (masuk/penjualan/keluar) |
| 13 | `produkvarianentity` | varian berat × rasa, harga & stok |
| 14 | `paketentity` | detail paket/bundling |
| 15 | `paketitementity` | isi paket |
| 16 | `riwayatpasswordentity` | riwayat hash password |
| 17 | `opsikeranjangentity` | komponen opsional di keranjang |
| 18 | `opsipesananentity` | snapshot komponen opsional di pesanan |
