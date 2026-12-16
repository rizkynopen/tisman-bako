# Catatan Perubahan Diagram — Tisman Bako

**Tanggal:** 16 Desember 2026
**Berkas SQL (jalankan berurutan di Supabase):**
1. `Database/patch-skema.sql`
2. `Database/patch-2-opsi-tambahan.sql`
3. `Database/patch-3-rls.sql` (RLS untuk tabel baru)
4. `Database/seed-data.sql` (seed minimal — sekali saja, database kosong)

**Dasar:** UI frontend + `Tisman-Bako-Dokumentasi-Diagram.md` / `diagram.md` + `Spesifikasi-Teknis-Final.md`

Dokumen ini mencatat apa yang perlu **ditambahkan atau diubah** pada Class Diagram, Use Case, Sequence, State Machine, dan tabel model data supaya cocok dengan SQL. Semua butir diberi sumber: **SQL awal** (sudah ada dari SQL temanmu) atau **patch** (tambahan kita).

---

## 1. Ringkasan patch & seed

| # | Perubahan | Alasan (layar / aturan) |
|---|---|---|
| 1 | `ProdukEntity` + `ukuran`, `beratGram` | Kartu produk menampilkan `32 lembar` / `20 pcs` / `1 set`; ongkir butuh berat total |
| 2 | Tabel `ProdukVarianEntity` | Detail produk: pilih Berat × Varian rasa, harga & stok berbeda |
| 3 | `ItemKeranjangEntity` + `varianID`, `ItemPesananEntity` + `varianID` | Varian terpilih harus tersimpan agar stok varian terpotong |
| 4 | Tabel `PaketEntity`, `PaketItemEntity` | Beranda "Rekomendasi Paket", `/paket/:id`, admin Paket/Bundling |
| 5 | `PesananEntity` status + `'Dibatalkan'` | Filter status admin & auto-cancel 15 menit |
| 6 | `MutasiStokEntity` + `dicatatOleh` | Kolom "Administrator" di halaman Barang Keluar |
| 7 | `BarangNonPenjualanEntity` + `produkID`, `dicatatOleh` | Use case barang keluar: "pilih produk" |
| 8 | Tabel `RiwayatPasswordEntity` | Lupa Password: password baru ≠ yang **pernah** dipakai |
| 9 | `UserEntity` + `fotoProfil` | Halaman Profil menyebut foto profil JPG/PNG maks 2 MB |
| 10 | Tabel `OpsiKeranjangEntity`, `OpsiPesananEntity` | Komponen tambahan opsional (Papir Reguler, Filter Karbon) di Keranjang, Beli Sekarang, Checkout |
| 11 | `seed-data.sql` (minimal): 2 akun demo, 1 produk per kategori + varian tembakau + 1 paket; tanpa alamat/pesanan/mutasi | Data awal bersih agar katalog tetap terisi satu contoh per kategori |

---

## 2. Checklist perubahan pada diagram

### 2.1 Class Diagram

**a. Menambahkan 6 entity baru:**

| Entity | Atribut | Relasi |
|---|---|---|
| **ProdukVarianEntity** | `varianID` (PK), `produkID` (FK), `berat`, `rasa`, `beratGram`, `harga`, `stok`, `isAktif` | ProdukEntity 1 ── 0..* ProdukVarianEntity |
| **PaketEntity** | `paketID` (PK), `produkID` (FK, unik), `namaPaket`, `deskripsi`, `hargaPaket`, `fotoPaket`, `isAktif`, `tampilDiBeranda`, `createdAt` | PaketEntity 1 ── 1 ProdukEntity • PaketEntity 1 ── 1..* PaketItemEntity |
| **PaketItemEntity** | `paketItemID` (PK), `paketID` (FK), `produkID` (FK), `jumlah` | PaketItemEntity * ── 1 ProdukEntity |
| **RiwayatPasswordEntity** | `riwayatID` (PK), `userID` (FK), `passwordHash`, `digantiPada` | UserEntity 1 ── 0..* RiwayatPasswordEntity |
| **OpsiKeranjangEntity** | `opsiKeranjangID` (PK), `itemKeranjangID` (FK), `produkID` (FK), `jumlah` | ItemKeranjangEntity 1 ── 0..* OpsiKeranjangEntity • OpsiKeranjangEntity * ── 1 ProdukEntity |
| **OpsiPesananEntity** | `opsiPesananID` (PK), `itemPesananID` (FK), `produkID` (FK), `namaProduk` (snapshot), `hargaSatuan` (snapshot), `jumlah` | ItemPesananEntity 1 ── 0..* OpsiPesananEntity • OpsiPesananEntity * ── 1 ProdukEntity |

> **Keputusan penting untuk paket:** setiap paket tetap punya **satu baris `ProdukEntity` berkategori `Paket`** (dipakai kartu katalog, keranjang, dan pesanan karena frontend mengirim `produk_id`), lalu rinciannya disimpan di `PaketEntity` + `PaketItemEntity`. Tulis ini sebagai catatan di dekat `PaketEntity` pada diagram.

**b. Menambahkan atribut pada entity lama:**

| Entity | Tambah | Sumber |
|---|---|---|
| ProdukEntity | `ukuran`, `beratGram` | patch |
| ItemKeranjangEntity, ItemPesananEntity | `varianID` | patch |
| MutasiStokEntity | `dicatatOleh` | patch |
| BarangNonPenjualanEntity | `produkID`, `dicatatOleh` | patch |
| UserEntity | `fotoProfil` | patch |
| PaketEntity | `produkID` (menunjuk baris produk paket) | patch |
| PesananEntity | nilai status `'Dibatalkan'` (bukan atribut baru) | patch |

**c. Melengkapi atribut yang sudah ada di SQL tetapi belum digambar** (SQL awal / patch):

| Entity | Sudah ada di diagram | Ada di SQL tetapi belum di diagram |
|---|---|---|
| **ItemKeranjangEntity** | `itemKeranjangID`, `keranjangID`, `produkID`, `jumlah` | `varianBerat`, `varianRasa` (SQL awal) · `varianID` (patch) |
| **ItemPesananEntity** | `itemPesananID`, `transaksiID`, `produkID`, `jumlah`, `hargaSatuan` | `namaProduk`, `varianBerat`, `varianRasa` (SQL awal) · `varianID` (patch) |

Selain itu `diagram.md` versi 16 Des 2026 **sudah** memuat atribut SQL awal berikut — tidak perlu diubah: `role`, `username`, `namaPenerima`, `nomorHpPenerima`, `fotoProduk`, `isAktif`, `ongkosKirim`, `tanggalResiDiinput`, `waktuBayar`, `namaPemasok`, serta entity `ItemKeranjangEntity` & `ItemPesananEntity`.

**d. Menambahkan relasi & multiplicity:**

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

### 2.2 Use Case Diagram

- **Menambahkan use case `Mengelola Paket / Bundling`** — aktor **Administrator**, `<<Include>>` Login (atau extend dari "Mengelola Inventaris Produk"). Dasar: UI admin `/admin/paket` + modal Buat Paket; daftar 14 use case di `diagram.md` belum memuatnya.
- **Menambahkan use case `Melihat Detail Paket`** — aktor Guest dan Pembeli, `<<Extend>>` ke "Melihat Halaman Beranda" (halaman `/paket/:id`).
- Opsional: tambah **Profil Administrator** (ada di Figma, tidak di use case diagram).
- Catatan: "Melihat Katalog Produk" sebaiknya diberi aktor Guest dan Pembeli.
- Use case **Mengelola Keranjang Belanja** dan **Beli Sekarang** sudah menyebut komponen opsional; tidak perlu diubah — sekarang SQL mendukungnya (`OpsiKeranjangEntity`, `OpsiPesananEntity`).

### 2.3 Sequence Diagram

| Diagram | Tambahan / perubahan |
|---|---|
| **Alur admin paket** (baru) | `tampilkanDaftarPaket()` → `simpanPaket(nama, harga, item[], ...)` → simpan `ProdukEntity` (kategori 'Paket') → `PaketEntity` → `PaketItemEntity`; ubah/hapus paket serupa |
| **Sequence Beranda** | `ambilRekomendasiPaket()` → `PaketEntity` — valid setelah patch |
| **Tambahan dari Beranda / Beli Sekarang** | `idProdukOrPaket` tetap memakai `produkID` baris produk paket |
| **Sequence Keranjang / Beli Sekarang** | Sudah mengoper `varian` dan `opsiTambahan`; tambahkan penyimpanan `varianID` (item) serta `OpsiKeranjangEntity` dan `OpsiPesananEntity`; validasi stok per varian |
| **Sequence Checkout** | Salin item + opsi (nama & harga saat itu) ke `ItemPesananEntity` + `OpsiPesananEntity`; hitung total = item + opsi + ongkir |
| **Auto-cancel QRIS** | Tambah sequence/job `validasiBatasWaktuQRIS15Menit()` → `PesananEntity.statusPesanan = 'Dibatalkan'`, `PembayaranEntity.statusPembayaran = 'Kedaluwarsa'` |
| **Sequence barang masuk/keluar** | Tambah langkah simpan `dicatatOleh = userID Administrator` pada `MutasiStokEntity` |
| **Sequence lupa password** | Tambah cek "password baru ≠ semua hash di `RiwayatPasswordEntity`" |
| **Sequence admin pesanan** | Tidak berubah; SQL sudah mendukung |
| **Sequence guest beli sekarang → login → checkout** | Tidak berubah |

### 2.4 State Machine / Activity

- **Status pesanan:** tambahkan **`Dibatalkan`** + transisi `Menunggu Pembayaran → Dibatalkan` (otomatis 15 menit atau admin). `Selesai` dan `Dibatalkan` final.
- **Status pembayaran (keputusan 16 Des 2026): memakai `Berhasil`** — urutan: `Menunggu → Berhasil | Kedaluwarsa`. **Bukan** `Lunas` dan tidak ada `Gagal`. Perbaiki teks `diagram.md` yang menyebut "Status Pembayaran Belum Lunas" agar memakai istilah tersebut (nilai tetap `Berhasil`).
- **Stok bervarian:** acuan stok pindah ke `ProdukVarianEntity.stok`; `ProdukEntity.stokTersedia` tetap dipakai untuk angka katalog. Untuk paket, stok dihitung `MIN(FLOOR(stok komponen ÷ jumlah))`.
- **Role:** nilai DB `Pembeli` / `Administrator`.

### 2.5 Model Data Relasional (§5 dokumen)

Tambahkan tabel/kolom berikut pada bagian model data:

```
produk_varian    (id PK, produk_id FK, berat, rasa, berat_gram, harga, stok, is_aktif)
paket            (id PK, produk_id FK UNIQUE, nama_paket, deskripsi, harga_paket,
                  foto_paket, is_aktif, tampil_di_beranda, created_at)
paket_item       (id PK, paket_id FK, produk_id FK, jumlah)
riwayat_password (id PK, user_id FK, password_hash, diganti_pada)
opsi_keranjang   (id PK, item_keranjang_id FK, produk_id FK, jumlah)
opsi_pesanan     (id PK, item_pesanan_id FK, produk_id FK, nama_produk, harga_satuan, jumlah)

produk               + ukuran, berat_gram
keranjang_item       + varian_id
pesanan_item         + varian_id
pesanan              status + 'Dibatalkan'
mutasi_stok          + dicatat_oleh
barang_non_penjualan + produk_id, dicatat_oleh
users                + foto_profil
```

---

## 3. Yang belum dimasukkan / catatan

| Hal | Keterangan |
|---|---|
| **`Gagal` / `Lunas`** | Sudah diputuskan: tidak dipakai. Nilai status pembayaran tetap `Menunggu`, `Berhasil`, `Kedaluwarsa` (mengikuti SQL) |
| **Upload foto** | Kolom path sudah ada (`fotoProduk`, `fotoPaket`, `fotoProfil`), tetapi frontend belum mengirim `multipart/form-data` |
| **`alasan` barang keluar** | Tetap memakai `MutasiStokEntity.keterangan`; layar Barang Keluar membaca dari mutasi, bukan `BarangNonPenjualanEntity` |
| **Stok paket & subtotal** | Sengaja tidak disimpan — selalu dihitung backend |
| **`opsiTambahan`** | ✅ Sudah ditambah (patch 2); backend perlu menyimpan opsi saat keranjang, checkout, dan memotong stok opsi saat pembayaran berhasil |
| **Seed data** | ✅ Ada di `seed-data.sql` versi minimal: 2 akun demo, 1 produk per kategori (Tembakau, Papir, Filter, Aksesori, Paket), 4 varian tembakau, 1 paket. Tanpa alamat, pesanan, pembayaran, mutasi. Laporan omset kosong sampai ada transaksi nyata. Versi demo lengkap (22 produk, 6 paket, TRX-2026001) ada di riwayat git commit `09b9d0d` |

---

## 4. Urutan eksekusi & urutan mengerjakan diagram

**SQL (Supabase):**
1. SQL awal temanmu (12 tabel + blok RLS)
2. `patch-skema.sql`
3. `patch-2-opsi-tambahan.sql`
4. `patch-3-rls.sql`
5. `seed-data.sql` (minimal; sekali, database kosong)

**Diagram (diperbarui agar sesuai):**
1. **Class diagram:** tambah 6 entity + atribut + relasi (bagian 2.1), lengkapi atribut ItemKeranjang/ItemPesanan.
2. **Use case:** tambah `Mengelola Paket / Bundling` dan `Melihat Detail Paket`.
3. **Sequence:** tambah alur admin paket, langkah `varianID`, `opsiTambahan`, `dicatatOleh`, cek riwayat password.
4. **State machine:** tambah status `Dibatalkan` + transisi auto-cancel; tetap `Berhasil` untuk pembayaran.
5. **Model data (§5):** sinkronkan daftar tabel & kolom.
