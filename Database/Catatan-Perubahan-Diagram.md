# Catatan Perubahan Diagram — Tisman Bako

**Tanggal:** 16 Desember 2026
**Pasangan berkas:** `Database/patch-skema.sql` (dijalankan di Supabase)
**Dasar:** UI frontend yang sudah dibuat + `Tisman-Bako-Dokumentasi-Diagram.md` + `Spesifikasi-Teknis-Final.md`

Dokumen ini mencatat apa yang perlu **ditambahkan atau diubah** pada Class Diagram, Use Case, Sequence, State Machine, dan tabel model data supaya cocok dengan patch SQL. Ada dua kelompok:

- **Dari patch SQL** — belum ada di SQL temanmu, jadi wajib digambar.
- **Sudah ada di SQL awal tapi belum di class diagram** — tinggal disinkronkan.

---

## 1. Ringkasan patch SQL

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

---

## 2. Class Diagram

### 2.1 Entitas baru

| Entity | Atribut | Relasi |
|---|---|---|
| **ProdukVarianEntity** | `varianID` (PK), `produkID` (FK), `berat`, `rasa`, `beratGram`, `harga`, `stok`, `isAktif` | ProdukEntity 1 ── 0..* ProdukVarianEntity |
| **PaketEntity** | `paketID` (PK), `produkID` (FK, unik), `namaPaket`, `deskripsi`, `hargaPaket`, `fotoPaket`, `isAktif`, `tampilDiBeranda`, `createdAt` | PaketEntity 1 ── 1 ProdukEntity • PaketEntity 1 ── 1..* PaketItemEntity |
| **PaketItemEntity** | `paketItemID` (PK), `paketID` (FK), `produkID` (FK), `jumlah` | PaketItemEntity * ── 1 ProdukEntity |
| **RiwayatPasswordEntity** | `riwayatID` (PK), `userID` (FK), `passwordHash`, `digantiPada` | UserEntity 1 ── 0..* RiwayatPasswordEntity |

> **Keputusan penting untuk paket:** setiap paket tetap punya **satu baris `ProdukEntity` berkategori `Paket`** (dipakai kartu katalog, keranjang, dan pesanan karena frontend mengirim `produk_id`), lalu rinciannya disimpan di `PaketEntity` + `PaketItemEntity`. Tulis ini sebagai catatan di dekat `PaketEntity` pada diagram.

### 2.2 Entitas item di `diagram.md` terbaru (16 Des 2026)

`diagram.md` sudah memuat `ItemKeranjangEntity` dan `ItemPesananEntity`, jadi keduanya **tidak perlu ditambah lagi** ke class diagram. Yang belum lengkap hanya atributnya dibanding SQL:

| Entity | Sudah ada di diagram | Ada di SQL tetapi belum di diagram |
|---|---|---|
| **ItemKeranjangEntity** | `itemKeranjangID`, `keranjangID`, `produkID`, `jumlah` | `varianBerat`, `varianRasa` (SQL awal) · `varianID` (patch) |
| **ItemPesananEntity** | `itemPesananID`, `transaksiID`, `produkID`, `jumlah`, `hargaSatuan` | `namaProduk`, `varianBerat`, `varianRasa` (SQL awal) · `varianID` (patch) |

Kedua relasi berikut di class diagram kini terwakili lewat entity item tersebut:

- KeranjangEntity 0..* ── 0..* ProdukEntity → lewat `ItemKeranjangEntity`
- PesananEntity 0..* ── 1..* ProdukEntity → lewat `ItemPesananEntity`

### 2.3 Atribut tambahan pada entitas lama

| Entity | Tambah | Sumber |
|---|---|---|
| ProdukEntity | `ukuran`, `beratGram` | patch |
| ItemKeranjangEntity, ItemPesananEntity | `varianID` | patch |
| PesananEntity | nilai status `'Dibatalkan'` (bukan atribut baru) | patch |
| MutasiStokEntity | `dicatatOleh` | patch |
| BarangNonPenjualanEntity | `produkID`, `dicatatOleh` | patch |
| UserEntity | `fotoProfil` | patch |
| UserEntity | `role`, `username` | sudah ada di SQL awal |
| AlamatEntity | `namaPenerima`, `nomorHpPenerima` | sudah ada di SQL awal |
| ProdukEntity | `fotoProduk`, `isAktif` | sudah ada di SQL awal |
| PesananEntity | `ongkosKirim`, `tanggalResiDiinput` | sudah ada di SQL awal |
| PembayaranEntity | `waktuBayar` | sudah ada di SQL awal |
| MutasiStokEntity | `namaPemasok` | sudah ada di SQL awal |
| PaketEntity | `produkID` (menunjuk baris produk paket) | patch |

> `diagram.md` versi 16 Des 2026 sudah memuat `role`, `username`, `namaPenerima`, `nomorHpPenerima`, `fotoProduk`, `isAktif`, `ongkosKirim`, `tanggalResiDiinput`, `waktuBayar`, `namaPemasok`. Jadi baris "sudah ada di SQL awal" di atas tinggal sebagai catatan; yang **belum** digambar hanyalah kolom hasil patch (`ukuran`, `beratGram`, `varianID`, `dicatatOleh`, `fotoProfil`, `produkID` di BarangNonPenjualan, `PaketEntity`).

### 2.4 Relasi & multiplicity baru

```
ProdukEntity 1 ── 0..* ProdukVarianEntity
PaketEntity 1 ── 1 ProdukEntity            (baris produk berkategori 'Paket')
PaketEntity 1 ── 1..* PaketItemEntity
PaketItemEntity * ── 1 ProdukEntity
UserEntity 1 ── 0..* RiwayatPasswordEntity
ItemKeranjangEntity * ── 0..1 ProdukVarianEntity
ItemPesananEntity * ── 0..1 ProdukVarianEntity
BarangNonPenjualanEntity * ── 0..1 ProdukEntity   (boleh NULL)
MutasiStokEntity * ── 0..1 UserEntity             (dicatatOleh, boleh NULL)
```

---

## 3. Use Case Diagram

| Tambahan | Aktor | Relasi | Alasan |
|---|---|---|---|
| **Mengelola Paket / Bundling** | Administrator | `<<Include>>` Login (atau jadikan bagian `Mengelola Inventaris Produk` lewat extend) | UI admin `/admin/paket` + modal Buat Paket. Dokumen diagrammu sendiri mencatat menu ini ada di Figma tapi belum di use case diagram (temuan #6) |
| **Melihat Detail Paket** | Guest, Pembeli | `<<Extend>>` ke "Melihat Halaman Beranda" | Halaman `/paket/:id` |
| Opsional: **Profil Administrator** | Administrator | — | Ada di Figma, tidak di use case diagram |

Catatan: "Melihat Katalog Produk" sebaiknya diberi aktor **Guest dan Pembeli** (sesuai spesifikasi), tidak hanya sebagai extend.

---

## 4. Sequence Diagram

| Diagram | Tambahan / perubahan |
|---|---|
| **Alur admin paket** (baru) | `tampilkanDaftarPaket()` → `simpanPaket(nama, harga, item[], ...)` → simpan `ProdukEntity` (kategori 'Paket') → `PaketEntity` → `PaketItemEntity`; ubah/hapus paket serupa |
| **S25 Beranda** | `ambilRekomendasiPaket()` → `PaketEntity` — sekarang valid karena tabelnya ada |
| **S27 / S33** | `idProdukOrPaket` tetap memakai `produkID` baris produk paket; tidak perlu pesan baru |
| **S11 / S33 / S36** (varian) | Sudah mengoper `varian`; tambahkan penyimpanan `varianID` di item keranjang/pesanan dan validasi stok per `ProdukVarianEntity` |
| **Auto-cancel QRIS** | Tambah sequence/job `validasiBatasWaktuQRIS15Menit()` → `PesananEntity.statusPesanan = 'Dibatalkan'`, `PembayaranEntity.statusPembayaran = 'Kedaluwarsa'` (sudah dirujuk `CheckoutController`) |
| **S18 / S21** (barang masuk/keluar) | Tambah langkah simpan `dicatatOleh = userID Administrator` pada `MutasiStokEntity` (dan `BarangNonPenjualanEntity` bila dipakai) |
| **S48 / S49** (lupa password) | Tambah cek "password baru ≠ semua hash di `RiwayatPasswordEntity`" |
| **S29–S32** (admin pesanan) | Tidak berubah; SQL awal sudah mendukung |
| **S34** (guest beli sekarang → login → checkout) | Tidak berubah |

---

## 5. State Machine / Activity

- **Status pesanan:** tambahkan **`Dibatalkan`** dan transisi:
  - `Menunggu Pembayaran → Dibatalkan` oleh sistem setelah **15 menit** tanpa pembayaran (atau admin).
  - `Selesai` dan `Dibatalkan` bersifat final.
- Status pembayaran mengikuti SQL: `Menunggu → Berhasil | Kedaluwarsa`. *Belum diubah:* spesifikasi menulis `Lunas` dan `Gagal` — perlu diputuskan apakah database/disepakati ulang atau mengikuti SQL.
- **Stok:** untuk produk bervarian, acuan stok pindah ke `ProdukVarianEntity.stok`; `ProdukEntity.stokTersedia` sebaiknya = total seluruh varian.
- **Role:** nilai di DB `Pembeli` / `Administrator` (bukan `pembeli`/`admin`).

---

## 6. Model Data Relasional (§5 dokumen)

Tambahkan baris/kolom berikut pada bagian model data:

```
produk_varian (id PK, produk_id FK, berat, rasa, berat_gram, harga, stok, is_aktif)
paket         (id PK, produk_id FK UNIQUE, nama_paket, deskripsi, harga_paket,
               foto_paket, is_aktif, tampil_di_beranda, created_at)
paket_item    (id PK, paket_id FK, produk_id FK, jumlah)
riwayat_password (id PK, user_id FK, password_hash, diganti_pada)

produk        + ukuran, berat_gram
keranjang_item + varian_id
pesanan_item   + varian_id
pesanan        status + 'Dibatalkan'
mutasi_stok    + dicatat_oleh
barang_non_penjualan + produk_id, dicatat_oleh
users          + foto_profil
```

---

## 7. Yang sengaja belum dimasukkan ke patch (perlu keputusan)

| Hal | Keterangan |
|---|---|
| **`opsiTambahan`** (komponen opsional Papir Reguler / Filter Karbon di Keranjang) | Belum ada tabel/kolom. Pilihan: simpan sebagai baris produk terpisah di keranjang, atau tambah tabel opsi. UI saat ini juga belum mengirim checkbox "Lengkapi dengan komponen lain" |
| **`Gagal` / `Lunas`** untuk status pembayaran | SQL memakai `Berhasil`; spesifikasi memakai `Lunas` dan `Gagal`. Belum diubah |
| **Stok paket & subtotal** | Sengaja tidak disimpan — selalu dihitung (lihat butir catatan di patch SQL) |
| **Seed data** | Belum ada di patch; menyusul terpisah agar angka dashboard (16 produk, stok 433, menipis 3, habis 2) cocok |
| **Upload foto** | Kolom path sudah ada (`fotoProduk`, `fotoPaket`, `fotoProfil`), tetapi frontend belum mengirim `multipart/form-data` |
| **`alasan` barang keluar** | Tetap memakai `MutasiStokEntity.keterangan`; layar Barang Keluar membaca dari mutasi, bukan `BarangNonPenjualanEntity` |

---

## 8. Urutan mengerjakan di diagram

1. Class diagram: tambah 4 entity baru + 2 entity item + atribut/relasi (bagian 2).
2. Use case: tambah `Mengelola Paket / Bundling` dan `Melihat Detail Paket`.
3. State machine: tambah status `Dibatalkan` + transisi auto-cancel.
4. Sequence: tambah alur admin paket, langkah `varianID`, `dicatatOleh`, cek riwayat password.
5. Dokumen model data (§5): sinkronkan daftar tabel & kolom.
