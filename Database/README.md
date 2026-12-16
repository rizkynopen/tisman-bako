# Database Tisman Bako

Skema PostgreSQL (Supabase) final untuk backend FastAPI Tisman Bako.

## Berkas untuk diberikan ke teman

| Berkas | Wajib? | Isi |
|---|---|---|
| `skema-final.sql` | **ya** | Gabungan lengkap: skema awal + patch 1–3 + ekstensi pgcrypto. Untuk database **baru/kosong**. |
| `seed-data.sql` | tidak | Data awal: 2 akun, 1 produk tiap kategori (termasuk 1 paket), 4 varian tembakau. Tanpa alamat, pesanan, mutasi. |

Cara menjalankan di **project Supabase baru**:
1. Buka **SQL Editor → New query**.
2. Tempel seluruh isi `skema-final.sql` → **Run**.
3. (Opsional) tempel `seed-data.sql` → **Run**.
4. Isi `DATABASE_URL` di `BackEnd/.env` dengan connection string **Session pooler**
   project baru (jangan memakai anon key).

> Jangan menjalankan `skema-final.sql` di database yang tabelnya sudah ada
> (akan bentrok "already exists"). Untuk memperbarui database lama, jalankan
> berkas patch secara terpisah.

## Urutan bila memakai berkas terpisah

1. `schema_tisman_bako_final.sql` — 12 tabel awal + constraint + RLS
2. `patch-skema.sql` — `ProdukVarianEntity`, `PaketEntity`, `PaketItemEntity`,
   `RiwayatPasswordEntity`, kolom `ukuran`, `beratGram`, `varianID`,
   `dicatatOleh`, `fotoProfil`, `produkID` barang non-penjualan, status
   `Dibatalkan`, constraint `statusPesanan`
3. `patch-2-opsi-tambahan.sql` — `OpsiKeranjangEntity`, `OpsiPesananEntity`
4. `patch-3-rls.sql` — RLS + cabut hak anon/authenticated untuk 6 tabel baru
5. `seed-data.sql` — data awal (opsional)

Ekstensi `pgcrypto` dibutuhkan backend (hash password/OTP lewat `crypt`).
`skema-final.sql` sudah membuatnya; `seed-data.sql` juga memanggil
`CREATE EXTENSION IF NOT EXISTS pgcrypto`.

## Hasil akhir skema

- **18 tabel** di schema `public`:
  `userentity`, `sessionentity`, `otpentity`, `alamatentity`, `produkentity`,
  `keranjangentity`, `itemkeranjangentity`, `pesananentity`, `itempesananentity`,
  `pembayaranentity`, `barangnonpenjualanentity`, `mutasistokentity`,
  `produkvarianentity`, `paketentity`, `paketitementity`,
  `riwayatpasswordentity`, `opsikeranjangentity`, `opsipesananentity`
- **RLS aktif di 18 tabel**; hak `anon`/`authenticated` dicabut (skrip RLS
  otomatis melewati bagian ini bila peran tersebut tidak ada, mis. PostgreSQL
  biasa).
- Urutan transaksi menggunakan `seq_transaksi` (default `TRX-YYYYnnn`).
- Backend terhubung langsung ke database sebagai pemilik tabel (`postgres`);
  jangan memakai anon/service key Supabase di frontend.

## Berkas pendukung

- `Catatan-Perubahan-Diagram.md` — daftar perubahan diagram/analis sistem.
- `Tugas-Analis-Sistem.md` — daftar tugas untuk analis sistem.
- `patch-*.sql`, `schema_tisman_bako_final.sql` — sumber yang digabung ke
  `skema-final.sql`.
- `../BackEnd/README.md` — cara menjalankan backend & catatan implementasi.

## Perubahan skema yang mungkin dibutuhkan nanti

Untuk fitur yang masih tersisa (keranjang server-side, upload foto, ekspor
`.xlsx`, email OTP, ongkir RajaOngkir, kelola pesanan admin) **tidak perlu
perubahan skema**—tabel/kolomnya sudah tersedia:

- keranjang + opsi: `keranjangentity`, `itemkeranjangentity`, `opsikeranjangentity`
- foto: `fotoproduk`, `fotopaket`, `fotoprofil` (path file)
- ongkir: `ongkoskirim` di pesanan, `beratgram` di produk/varian
- pembayaran: `kodeqris`, `bataswaktu15menit`, `statuspembayaran`, `waktubayar`

Satu-satunya yang mungkin butuh tambahan kolom/tabel adalah **integrasi
payment gateway QRIS asli** (mis. referensi transaksi/order ID dari gateway
dan log callback/webhook). Implementasi saat ini memakai konfirmasi manual, jadi belum
memerlukannya.
