-- =====================================================================
-- Tisman Bako — Seed data awal MINIMAL
-- Dibuat: 16 Desember 2026
-- Jalankan di: Supabase -> SQL Editor -> New query -> Run
-- PRASYARAT: skema-final.sql (atau skema awal + patch 1–3) sudah dijalankan.
-- Jalankan SEKALI pada database kosong (kalau diulang akan bentrok primary key).
--
-- Isi:
--   - 2 akun awal:
--       budi@gmail.com / Pembeli123  (Pembeli, userID 1)
--       admin / Admin123             (Administrator, userID 2, username 'admin')
--   - 1 produk per kategori (agar katalog & filter kategori bisa diuji):
--       Tembakau : Tembakau Racik Original (bervarian)
--       Papir    : Papir Reguler
--       Filter   : Filter Karbon
--       Aksesori : Alat Linting Manual
--       Paket    : Paket Bundling Hemat (1 paket, isi 3 produk di atas)
--
-- TIDAK diisi (sengaja kosong / bersih):
--   alamat, keranjang, pesanan, pembayaran, mutasi stok, barang masuk,
--   barang keluar non-penjualan, sesi, OTP. Semua bisa ditambah lewat aplikasi.
--
-- Password di-hash dengan bcrypt (pgcrypto, cost 10). Jika backend memakai
-- Argon2, ganti hash-nya dengan hash Argon2 dari backend.
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Akun awal
-- ---------------------------------------------------------------------
INSERT INTO UserEntity
  (userID, namaLengkap, email, nomorHp, passwordHash, usiaTerverifikasi21Plus, role, username)
OVERRIDING SYSTEM VALUE VALUES
  (1, 'Budi Santoso', 'budi@gmail.com', '081234567890',
   crypt('Pembeli123', gen_salt('bf', 10)), true, 'Pembeli', NULL),
  (2, 'Administrator', 'admin@tismanbako.id', NULL,
   crypt('Admin123', gen_salt('bf', 10)), false, 'Administrator', 'admin');

-- ---------------------------------------------------------------------
-- 2. Produk: 1 per kategori
--    produkID 1 = Tembakau, 2 = Papir, 3 = Filter, 4 = Aksesori, 5 = Paket
--    Stok Paket Bundling Hemat = min(24, 80, 60) = 24 (dari stok komponen)
-- ---------------------------------------------------------------------
INSERT INTO ProdukEntity
  (produkID, namaProduk, kategori, deskripsi, hargaSatuan, stokTersedia,
   fotoProduk, isAktif, ukuran, beratGram)
OVERRIDING SYSTEM VALUE VALUES
  (1, 'Tembakau Racik Original', 'Tembakau',
   'Racikan original untuk pemakaian harian. Aroma tanah dan kayu manis yang tenang, cocok untuk peracik pemula.',
   45000, 24, '/img/kategori/tembakau.svg', true, '50g', 50),
  (2, 'Papir Reguler', 'Papir',
   'Papir tipis tanpa rasa tambahan. Isi 32 lembar per bungkus.',
   12000, 80, '/img/kategori/papir.svg', true, '32 lembar', 20),
  (3, 'Filter Karbon', 'Filter',
   'Filter dengan lapisan karbon aktif untuk menyaring sebagian tar.',
   15000, 60, '/img/kategori/filter.svg', true, '20 pcs', 80),
  (4, 'Alat Linting Manual', 'Aksesori',
   'Alat linting manual berbahan kuningan dengan permukaan antislip.',
   25000, 25, '/img/kategori/aksesori.svg', true, '1 pcs', 50),
  (5, 'Paket Bundling Hemat', 'Paket',
   'Paket hemat berisi tembakau, papir, dan filter dalam satu pembelian.',
   65000, 24, '/img/kategori/paket.svg', true, '1 set', 250);

-- ---------------------------------------------------------------------
-- 3. Varian tembakau: 50g/100g x Original/Menthol
-- ---------------------------------------------------------------------
INSERT INTO ProdukVarianEntity
  (varianID, produkID, berat, rasa, beratGram, harga, stok, isAktif)
OVERRIDING SYSTEM VALUE VALUES
  (1, 1, '50g',  'Original', 50,  45000, 24, true),
  (2, 1, '100g', 'Original', 100, 79000, 10, true),
  (3, 1, '50g',  'Menthol',  50,  48000, 6,  true),
  (4, 1, '100g', 'Menthol',  100, 83000, 4,  true);

-- ---------------------------------------------------------------------
-- 4. Paket Bundling Hemat <-> produk paket (produkID 5)
-- ---------------------------------------------------------------------
INSERT INTO PaketEntity
  (paketID, produkID, namaPaket, deskripsi, hargaPaket, fotoPaket,
   isAktif, tampilDiBeranda)
OVERRIDING SYSTEM VALUE VALUES
  (1, 5, 'Paket Bundling Hemat',
   'Paket disusun oleh administrator.',
   65000, '/img/kategori/paket.svg', true, true);

INSERT INTO PaketItemEntity (paketID, produkID, jumlah) VALUES
  (1, 1, 1),
  (1, 2, 1),
  (1, 3, 1);

-- ---------------------------------------------------------------------
-- 5. Riwayat password: hash saat ini sebagai riwayat (untuk aturan
--    "password baru != yang pernah dipakai"). Bukan data tampilan.
-- ---------------------------------------------------------------------
INSERT INTO RiwayatPasswordEntity (userID, passwordHash)
SELECT userID, passwordHash FROM UserEntity;

-- ---------------------------------------------------------------------
-- 6. Selaraskan sequence dengan ID yang sudah dipakai seed
-- ---------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('userentity', 'userid'),
              (SELECT MAX(userID) FROM UserEntity));
SELECT setval(pg_get_serial_sequence('produkentity', 'produkid'),
              (SELECT MAX(produkID) FROM ProdukEntity));
SELECT setval(pg_get_serial_sequence('produkvarianentity', 'varianid'),
              (SELECT MAX(varianID) FROM ProdukVarianEntity));
SELECT setval(pg_get_serial_sequence('paketentity', 'paketid'),
              (SELECT MAX(paketID) FROM PaketEntity));

COMMIT;

-- =====================================================================
-- CATATAN
-- =====================================================================
-- 1. Alamat, keranjang, pesanan, pembayaran, mutasi, barang masuk/keluar,
--    sesi, dan OTP sengaja kosong. Tambah lewat aplikasi saat backend jalan.
-- 2. Akun awal: budi@gmail.com / Pembeli123 ; admin / Admin123.
-- 3. Jangan jalankan seed ini dua kali.
-- 4. Kalau ingin data lengkap (22 produk, 6 paket, pesanan TRX-2026001,
--    7 mutasi, omset 6 bulan), ambil versi lama dari riwayat git
--    (commit 09b9d0d) — file seed-data.sql versi sebelumnya.
-- 5. Jika login gagal karena hash, cek ekstensi pgcrypto:
--    SELECT crypt('Pembeli123', gen_salt('bf', 10));
