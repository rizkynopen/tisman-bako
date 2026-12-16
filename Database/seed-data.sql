-- =====================================================================
-- Tisman Bako — Seed data demo
-- Dibuat: 16 Desember 2026
-- Jalankan di: Supabase -> SQL Editor -> New query -> Run
-- PRASYARAT: patch-skema.sql sudah dijalankan (tabel paket/varian/kolom tambahan).
-- Jalankan SEKALI pada database kosong (kalau diulang akan bentrok primary key).
--
-- Data ini mengikuti mock frontend (seed.ts) agar angka layar sama:
--   - 22 produk (16 barang + 6 paket), total stok barang 433,
--     stok menipis 3 (<=5), stok habis 2
--   - 6 paket (3 tampil di beranda)
--   - 2 akun: budi@gmail.com / Pembeli123, admin / Admin123
--   - pesanan TRX-2026001, 7 baris mutasi, 3 barang masuk, 2 barang keluar
--
-- Password di-hash dengan bcrypt (pgcrypto, cost 10). Jika backend memakai
-- Argon2, ganti nilainya dengan hash Argon2 dari backend.
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Akun demo
--    userID 1 = Budi (Pembeli) · userID 2 = Administrator (username: admin)
-- ---------------------------------------------------------------------
INSERT INTO UserEntity
  (userID, namaLengkap, email, nomorHp, passwordHash, usiaTerverifikasi21Plus, role, username)
OVERRIDING SYSTEM VALUE VALUES
  (1, 'Budi Santoso', 'budi@gmail.com', '081234567890',
   crypt('Pembeli123', gen_salt('bf', 10)), true, 'Pembeli', NULL),
  (2, 'Administrator', 'admin@tismanbako.id', NULL,
   crypt('Admin123', gen_salt('bf', 10)), false, 'Administrator', 'admin');

-- ---------------------------------------------------------------------
-- 2. Alamat milik Budi (utama + kantor)
-- ---------------------------------------------------------------------
INSERT INTO AlamatEntity
  (alamatID, userID, labelAlamat, alamatLengkap, kotaKabupaten, kodePos,
   isUtama, namaPenerima, nomorHpPenerima)
OVERRIDING SYSTEM VALUE VALUES
  (1, 1, NULL, 'Jalan Merdeka No. 12', 'Pekanbaru', '28111',
   true, 'Budi Santoso', '081234567890'),
  (2, 1, 'Alamat Kantor', 'Jalan Sudirman No. 45', 'Pekanbaru', '28111',
   false, 'Budi Santoso', '081234567890');

-- ---------------------------------------------------------------------
-- 3. Produk (ID 1–16 barang, 17–22 paket)
--    Stok paket = min(FLOOR(stok komponen / qty)) agar sama dengan kolom
--    STOK di tabel Admin -> Paket.
-- ---------------------------------------------------------------------
INSERT INTO ProdukEntity
  (produkID, namaProduk, kategori, deskripsi, hargaSatuan, stokTersedia,
   fotoProduk, isAktif, ukuran)
OVERRIDING SYSTEM VALUE VALUES
  (1, 'Tembakau Racik Original', 'Tembakau',
   'Racikan original untuk pemakaian harian. Aroma tanah dan kayu manis yang tenang, cocok untuk peracik pemula.',
   45000, 24, '/img/kategori/tembakau.svg', true, '50g'),
  (2, 'Tembakau Racik Menthol', 'Tembakau',
   'Sensasi dingin menthol dengan dasar tembakau ringan. Pas untuk tarikan yang lebih segar.',
   48000, 3, '/img/kategori/tembakau.svg', true, '50g'),
  (3, 'Tembakau Racik Klasik', 'Tembakau',
   'Rajangan klasik dengan aroma kuat. Stok sedang kosong dan menunggu kiriman pemasok.',
   42000, 0, '/img/kategori/tembakau.svg', true, '40g'),
  (4, 'Tembakau Racik Virginia', 'Tembakau',
   'Tembakau Virginia dengan rasa manis alami dan pembakaran lambat.',
   47000, 18, '/img/kategori/tembakau.svg', true, '50g'),
  (5, 'Tembakau Racik Burley', 'Tembakau',
   'Burley kering dengan tarikan ringan, favorit untuk campuran racikan malam.',
   44000, 30, '/img/kategori/tembakau.svg', true, '50g'),
  (6, 'Tembakau Racik Premium', 'Tembakau',
   'Tembakau pilihan dengan rajangan halus dan kelembapan terjaga.',
   88000, 9, '/img/kategori/tembakau.svg', true, '100g'),
  (7, 'Papir Reguler', 'Papir',
   'Papir tipis tanpa rasa tambahan. Isi 32 lembar per bungkus.',
   12000, 80, '/img/kategori/papir.svg', true, '32 lembar'),
  (8, 'Papir Slim', 'Papir',
   'Ukuran slim memanjang untuk lintingan rapi dengan tarikan ringan.',
   14000, 45, '/img/kategori/papir.svg', true, '50 lembar'),
  (9, 'Papir Organik', 'Papir',
   'Papir tanpa pemutih tambahan, cocok untuk peracik yang peka aroma.',
   16000, 22, '/img/kategori/papir.svg', true, '32 lembar'),
  (10, 'Papir Ukuran Besar', 'Papir',
   'Ukuran besar untuk lintingan panjang. Stok sedang kosong.',
   13000, 0, '/img/kategori/papir.svg', true, '25 lembar'),
  (11, 'Filter Karbon', 'Filter',
   'Filter dengan lapisan karbon aktif untuk menyaring sebagian tar.',
   15000, 60, '/img/kategori/filter.svg', true, '20 pcs'),
  (12, 'Filter Slim 6mm', 'Filter',
   'Diameter 6 mm, pas untuk papir slim. Isi 120 butir.',
   17000, 70, '/img/kategori/filter.svg', true, '120 pcs'),
  (13, 'Filter Karbon Premium', 'Filter',
   'Karbon aktif berlapis ganda dengan tarikan lebih ringan.',
   19000, 4, '/img/kategori/filter.svg', true, '20 pcs'),
  (14, 'Alat Linting Manual', 'Aksesori',
   'Alat linting manual berbahan kuningan dengan permukaan antislip.',
   25000, 25, '/img/kategori/aksesori.svg', true, '1 pcs'),
  (15, 'Korek Gas Custom', 'Aksesori',
   'Korek gas dengan semburan api stabil dan isi ulang.',
   18000, 40, '/img/kategori/aksesori.svg', true, '1 pcs'),
  (16, 'Tempat Tembakau Kulit', 'Aksesori',
   'Wadah kulit dengan lapisan dalam untuk menjaga kelembapan tembakau.',
   35000, 3, '/img/kategori/aksesori.svg', true, '1 pcs'),
  (17, 'Paket Bundling Hemat', 'Paket',
   'Paket hemat berisi tembakau, papir, dan filter dalam satu pembelian.',
   65000, 24, '/img/kategori/paket.svg', true, '1 set'),
  (18, 'Paket Tembakau Trio', 'Paket',
   'Tiga tembakau berbeda untuk mencoba beberapa karakter rasa sekaligus.',
   125000, 18, '/img/kategori/paket.svg', true, '1 set'),
  (19, 'Paket Racik Lengkap', 'Paket',
   'Paket lengkap untuk peracik yang ingin stok satu bulan.',
   98000, 9, '/img/kategori/paket.svg', true, '1 set'),
  (20, 'Paket Alat Racik', 'Paket',
   'Alat linting, papir, dan filter dalam satu paket siap pakai.',
   70000, 3, '/img/kategori/paket.svg', true, '1 set'),
  (21, 'Paket Hadiah', 'Paket',
   'Dikemas dalam kotak kayu, cocok untuk hadiah.',
   120000, 4, '/img/kategori/paket.svg', true, '1 kotak'),
  (22, 'Paket Pemula', 'Paket',
   'Pilihan pertama untuk yang baru mulai meracik.',
   62000, 30, '/img/kategori/paket.svg', true, '1 set');

-- ---------------------------------------------------------------------
-- 4. Varian produk (berat x rasa) untuk produk bervarian
-- ---------------------------------------------------------------------
INSERT INTO ProdukVarianEntity
  (varianID, produkID, berat, rasa, beratGram, harga, stok, isAktif)
OVERRIDING SYSTEM VALUE VALUES
  (1, 1, '50g',  'Original', 50,  45000, 24, true),
  (2, 1, '100g', 'Original', 100, 79000, 10, true),
  (3, 1, '50g',  'Menthol',  50,  48000, 6,  true),
  (4, 1, '100g', 'Menthol',  100, 83000, 4,  true),
  (5, 2, '50g',  'Menthol',  50,  48000, 3,  true),
  (6, 2, '100g', 'Menthol',  100, 83000, 0,  true);

-- ---------------------------------------------------------------------
-- 5. Paket / bundling (PaketEntity menunjuk baris produk paket di atas)
-- ---------------------------------------------------------------------
INSERT INTO PaketEntity
  (paketID, produkID, namaPaket, deskripsi, hargaPaket, fotoPaket,
   isAktif, tampilDiBeranda)
OVERRIDING SYSTEM VALUE VALUES
  (1, 17, 'Paket Bundling Hemat', 'Paket disusun oleh administrator.', 65000,
   '/img/kategori/paket.svg', true, true),
  (2, 22, 'Paket Pemula', 'Paket disusun oleh administrator.', 62000,
   '/img/kategori/paket.svg', true, true),
  (3, 19, 'Paket Racik Lengkap', 'Paket disusun oleh administrator.', 98000,
   '/img/kategori/paket.svg', true, true),
  (4, 21, 'Paket Hadiah', 'Paket disusun oleh administrator.', 120000,
   '/img/kategori/paket.svg', true, false),
  (5, 18, 'Paket Tembakau Trio', 'Paket disusun oleh administrator.', 125000,
   '/img/kategori/paket.svg', true, false),
  (6, 20, 'Paket Alat Racik', 'Paket disusun oleh administrator.', 70000,
   '/img/kategori/paket.svg', true, false);

INSERT INTO PaketItemEntity (paketID, produkID, jumlah) VALUES
  -- 1: Bundling Hemat
  (1, 1, 1), (1, 7, 1), (1, 11, 1),
  -- 2: Pemula
  (2, 5, 1), (2, 8, 1), (2, 12, 1),
  -- 3: Racik Lengkap
  (3, 6, 1), (3, 7, 2), (3, 11, 2),
  -- 4: Hadiah
  (4, 1, 1), (4, 4, 1), (4, 9, 1), (4, 13, 1),
  -- 5: Tembakau Trio
  (5, 1, 1), (5, 4, 1), (5, 5, 1),
  -- 6: Alat Racik
  (6, 14, 1), (6, 15, 1), (6, 16, 1);

-- ---------------------------------------------------------------------
-- 6. Pesanan demo TRX-2026001 (status Dalam Pengiriman, sudah dibayar)
-- ---------------------------------------------------------------------
INSERT INTO PesananEntity
  (transaksiID, userID, alamatPengirimanID, kurirDipilih, nomorResi,
   statusPesanan, totalBayar, tanggalTransaksi, ongkosKirim, tanggalResiDiinput)
VALUES
  ('TRX-2026001', 1, 1, 'JNE Reguler', 'JNE-998123', 'Dalam Pengiriman',
   100000, '2026-11-10 09:00:00+07', 10000, '2026-11-10 12:00:00+07');

INSERT INTO ItemPesananEntity
  (itemPesananID, transaksiID, produkID, namaProduk, hargaSatuan, jumlah,
   varianBerat, varianRasa, varianID)
OVERRIDING SYSTEM VALUE VALUES
  (1, 'TRX-2026001', 1, 'Tembakau Racik Original', 45000, 2,
   '50g', 'Original', 1);

INSERT INTO PembayaranEntity
  (pembayaranID, transaksiID, metodeBayar, kodeQRIS, nominalTagihan,
   batasWaktu15Menit, statusPembayaran, waktuBayar)
OVERRIDING SYSTEM VALUE VALUES
  (1, 'TRX-2026001', 'QRIS', 'CONTOH-TRX-2026001', 100000,
   '2026-11-10 09:15:00+07', 'Berhasil', '2026-11-10 09:05:00+07');

-- ---------------------------------------------------------------------
-- 7. Mutasi stok (7 baris: masuk 180, keluar 12)
--    - Masuk: namaPemasok wajib
--    - Keluar non-penjualan: keterangan (alasan) wajib
--    - dicatatOleh = Administrator (userID 2)
-- ---------------------------------------------------------------------
INSERT INTO MutasiStokEntity
  (mutasiID, produkID, jenisMutasi, jumlah, tanggalMutasi, keterangan,
   namaPemasok, dicatatOleh)
OVERRIDING SYSTEM VALUE VALUES
  (1, 1,  'Masuk', 50, '2026-11-03 09:00:00+07',
   'Restock dari Pemasok Contoh A', 'Pemasok Contoh A', 2),
  (2, 7,  'Masuk', 100, '2026-11-05 09:00:00+07',
   'Restock dari Pemasok Contoh B', 'Pemasok Contoh B', 2),
  (3, 2,  'Penjualan', 3, '2026-11-07 12:00:00+07',
   'Pesanan demo', NULL, NULL),
  (4, 11, 'Keluar non-penjualan', 5, '2026-11-08 10:00:00+07',
   'Kemasan rusak', NULL, 2),
  (5, 1,  'Penjualan', 2, '2026-11-10 09:05:00+07',
   'Pesanan TRX-2026001', NULL, NULL),
  (6, 4,  'Masuk', 30, '2026-11-12 09:00:00+07',
   'Restock dari Pemasok Contoh A', 'Pemasok Contoh A', 2),
  (7, 8,  'Keluar non-penjualan', 2, '2026-11-14 10:00:00+07',
   'Sampel', NULL, 2);

-- ---------------------------------------------------------------------
-- 8. Riwayat password: masukkan hash saat ini sebagai riwayat
-- ---------------------------------------------------------------------
INSERT INTO RiwayatPasswordEntity (userID, passwordHash)
SELECT userID, passwordHash FROM UserEntity;

-- ---------------------------------------------------------------------
-- 9. Selaraskan sequence dengan ID yang sudah dipakai seed
-- ---------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('userentity', 'userid'),
              (SELECT MAX(userID) FROM UserEntity));
SELECT setval(pg_get_serial_sequence('alamatentity', 'alamatid'),
              (SELECT MAX(alamatID) FROM AlamatEntity));
SELECT setval(pg_get_serial_sequence('produkentity', 'produkid'),
              (SELECT MAX(produkID) FROM ProdukEntity));
SELECT setval(pg_get_serial_sequence('produkvarianentity', 'varianid'),
              (SELECT MAX(varianID) FROM ProdukVarianEntity));
SELECT setval(pg_get_serial_sequence('paketentity', 'paketid'),
              (SELECT MAX(paketID) FROM PaketEntity));
SELECT setval(pg_get_serial_sequence('itempesananentity', 'itempesananid'),
              (SELECT MAX(itemPesananID) FROM ItemPesananEntity));
SELECT setval(pg_get_serial_sequence('pembayaranentity', 'pembayaranid'),
              (SELECT MAX(pembayaranID) FROM PembayaranEntity));
SELECT setval(pg_get_serial_sequence('mutasistokentity', 'mutasiid'),
              (SELECT MAX(mutasiID) FROM MutasiStokEntity));

-- Seed memakai TRX-2026001; pastikan transaksi berikutnya mulai dari 002
SELECT setval('seq_transaksi', 1, true);

COMMIT;

-- =====================================================================
-- CATATAN
-- =====================================================================
-- 1. BarangNonPenjualanEntity sengaja tidak diisi: layar Barang Keluar di UI
--    mengambil data dari MutasiStokEntity (jenis='Keluar non-penjualan').
-- 2. Laporan omset akan dihitung backend dari PembayaranEntity (status
--    'Berhasil') + ItemPesananEntity. Seed hanya punya 1 pembayaran
--    berhasil (Rp100.000, Nov 2026), jadi grafik omset tidak akan menampilkan
--    angka demo statis 6 bulan seperti mock.
-- 3. Untuk produk bervarian, angka "Sisa" di kartu katalog memakai
--    stokTersedia; stok per varian ada di ProdukVarianEntity.
-- 4. Akun: budi@gmail.com / Pembeli123 ; admin / Admin123.
-- 5. Jika login gagal karena hash, cek ekstensi pgcrypto sudah aktif:
--    SELECT crypt('Pembeli123', gen_salt('bf', 10));
