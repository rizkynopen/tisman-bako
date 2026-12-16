-- =====================================================================
-- Tisman Bako — Patch skema untuk melengkapi SQL awal
-- Dibuat: 16 Desember 2026
-- Jalankan di: Supabase -> SQL Editor -> New query -> Run
--
-- Isi patch:
--   1. ProdukEntity        : += ukuran, beratGram
--   2. ProdukVarianEntity  : tabel baru (berat x rasa, harga & stok sendiri)
--   3. ItemKeranjangEntity, ItemPesananEntity : += varianID
--   4. PaketEntity, PaketItemEntity : tabel baru (paket/bundling)
--   5. PesananEntity       : status += 'Dibatalkan'
--   6. MutasiStokEntity    : += dicatatOleh
--   7. BarangNonPenjualanEntity : += produkID, dicatatOleh
--   8. RiwayatPasswordEntity : tabel baru
--   9. UserEntity          : += fotoProfil
--
-- Aman dijalankan berulang (IF NOT EXISTS / DROP CONSTRAINT IF EXISTS).
-- Semua nama tabel & kolom mengikuti penulisan pada SQL awal (tanpa tanda kutip,
-- sehingga PostgreSQL menyimpannya dalam huruf kecil).
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Kolom tambahan pada produk
--    ukuran   : satuan tampil di kartu, mis. '32 lembar', '20 pcs', '1 set'
--    beratGram: berat untuk hitung ongkir (beratTotal di sequence Checkout)
-- ---------------------------------------------------------------------
ALTER TABLE ProdukEntity ADD COLUMN IF NOT EXISTS ukuran varchar(30);
ALTER TABLE ProdukEntity ADD COLUMN IF NOT EXISTS beratGram integer CHECK (beratGram > 0);

-- ---------------------------------------------------------------------
-- 2. Varian produk: satu baris = satu kombinasi berat x rasa
--    Dipakai halaman Detail Produk (chip Berat / Varian rasa),
--    keranjang, pesanan, dan Restock/Edit di admin.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ProdukVarianEntity (
  varianID   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produkID   bigint NOT NULL REFERENCES ProdukEntity (produkID) ON DELETE CASCADE,
  berat      varchar(30),
  rasa       varchar(50),
  beratGram  integer CHECK (beratGram > 0),
  harga      numeric(12,2) NOT NULL CHECK (harga > 0),
  stok       integer NOT NULL DEFAULT 0 CHECK (stok >= 0),
  isAktif    boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_produkvarian_kombinasi
  ON ProdukVarianEntity (produkID, COALESCE(berat, ''), COALESCE(rasa, ''));
CREATE INDEX IF NOT EXISTS ix_produkvarian_produkid ON ProdukVarianEntity (produkID);

-- ---------------------------------------------------------------------
-- 3. Item keranjang & item pesanan menunjuk varian terpilih
--    varianBerat/varianRasa tetap disimpan sebagai salinan teks (snapshot).
--    varianID sengaja NULL-able: produk tanpa varian memakai NULL.
-- ---------------------------------------------------------------------
ALTER TABLE ItemKeranjangEntity ADD COLUMN IF NOT EXISTS varianID bigint
  REFERENCES ProdukVarianEntity (varianID) ON DELETE SET NULL;
ALTER TABLE ItemPesananEntity ADD COLUMN IF NOT EXISTS varianID bigint
  REFERENCES ProdukVarianEntity (varianID) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 4. Paket / bundling
--    Setiap paket tetap punya SATU baris ProdukEntity berkategori 'Paket'
--    (dipakai kartu katalog, keranjang, pesanan — id itu yang dikirim frontend).
--    Rincian isi paket ada di PaketItemEntity.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS PaketEntity (
  paketID          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produkID         bigint NOT NULL UNIQUE REFERENCES ProdukEntity (produkID) ON DELETE CASCADE,
  namaPaket        varchar(150) NOT NULL,
  deskripsi        text,
  hargaPaket       numeric(12,2) NOT NULL CHECK (hargaPaket > 0),
  fotoPaket        varchar(255),
  isAktif          boolean NOT NULL DEFAULT true,
  tampilDiBeranda  boolean NOT NULL DEFAULT false,
  createdAt        timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS PaketItemEntity (
  paketItemID  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  paketID      bigint NOT NULL REFERENCES PaketEntity (paketID) ON DELETE CASCADE,
  produkID     bigint NOT NULL REFERENCES ProdukEntity (produkID),
  jumlah       integer NOT NULL CHECK (jumlah > 0),
  CONSTRAINT uq_paketitem UNIQUE (paketID, produkID)
);
CREATE INDEX IF NOT EXISTS ix_paketitem_produkid ON PaketItemEntity (produkID);

-- ---------------------------------------------------------------------
-- 5. Status pesanan: tambahkan 'Dibatalkan'
--    (auto-cancel 15 menit & pembatalan oleh admin)
-- ---------------------------------------------------------------------
ALTER TABLE PesananEntity DROP CONSTRAINT IF EXISTS ck_pesananentity_status;
ALTER TABLE PesananEntity ADD CONSTRAINT ck_pesananentity_status CHECK (statusPesanan IN
  ('Menunggu Pembayaran', 'Diproses', 'Dalam Pengiriman', 'Selesai', 'Dibatalkan'));

-- ---------------------------------------------------------------------
-- 6. Siapa yang mencatat mutasi stok (kolom "Administrator" di UI)
-- ---------------------------------------------------------------------
ALTER TABLE MutasiStokEntity ADD COLUMN IF NOT EXISTS dicatatOleh bigint
  REFERENCES UserEntity (userID) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_mutasistok_dicatatoleh ON MutasiStokEntity (dicatatOleh);

-- ---------------------------------------------------------------------
-- 7. Barang keluar non-penjualan: kaitkan ke produk & pencatat
--    (use case: "pilih produk"; kolom boleh NULL untuk data lama)
-- ---------------------------------------------------------------------
ALTER TABLE BarangNonPenjualanEntity ADD COLUMN IF NOT EXISTS produkID bigint
  REFERENCES ProdukEntity (produkID) ON DELETE SET NULL;
ALTER TABLE BarangNonPenjualanEntity ADD COLUMN IF NOT EXISTS dicatatOleh bigint
  REFERENCES UserEntity (userID) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 8. Riwayat password
--    Constraint Lupa Password: password baru harus berbeda dari password
--    yang PERNAH dipakai.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS RiwayatPasswordEntity (
  riwayatID     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  userID        bigint NOT NULL REFERENCES UserEntity (userID) ON DELETE CASCADE,
  passwordHash  text NOT NULL,
  digantiPada   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_riwayatpassword_userid
  ON RiwayatPasswordEntity (userID, digantiPada DESC);

-- ---------------------------------------------------------------------
-- 9. Foto profil (halaman Profil menyebut JPG/PNG maks 2 MB)
-- ---------------------------------------------------------------------
ALTER TABLE UserEntity ADD COLUMN IF NOT EXISTS fotoProfil varchar(255);

COMMIT;

-- =====================================================================
-- CATATAN UNTUK BACKEND SETELAH PATCH INI
-- =====================================================================
-- 1. PAKET
--    Saat admin membuat paket, dalam SATU transaksi buat:
--      (a) ProdukEntity kategori 'Paket', isAktif = isAktif paket,
--          hargaSatuan = hargaPaket, stokTersedia = stok paket (lihat butir 2);
--      (b) PaketEntity dengan produkID = id baris (a);
--      (c) PaketItemEntity untuk tiap isi paket.
--    Keranjang & pesanan tetap memakai produkID baris produk paket.
--
-- 2. STOK & HARGA PAKET TIDAK DISIMPAN SEBAGAI KOLOM:
--      stok paket   = MIN(FLOOR(stok komponen / jumlah komponen))
--      harga normal = SUM(hargaSatuan komponen * jumlah)
--      hemat        = harga normal - hargaPaket
--
-- 3. PRODUK BERVARIAN
--    Harga & stok yang mengikat ada di ProdukVarianEntity. ProdukEntity.hargaSatuan
--    dan stokTersedia dipertahankan untuk tampilan katalog (saran: stokTersedia =
--    jumlah stok semua varian). Batas qty keranjang mengikuti stok varian.
--    Frontend saat ini mengirim varian_id: null di POST /checkout/pesanan —
--    perlu diperbaiki agar varianID ikut terkirim.
--
-- 4. PEMBATALAN OTOMATIS 15 MENIT
--    Job backend: PesananEntity yang statusPesanan = 'Menunggu Pembayaran'
--    dan PembayaranEntity.batasWaktu15Menit sudah lewat → ubah statusPembayaran
--    menjadi 'Kedaluwarsa' dan statusPesanan menjadi 'Dibatalkan'.
--    (Nilai 'Kedaluwarsa' sudah ada di CHECK SQL awal.)
--
-- 5. dicatatOleh diisi userID Administrator yang melakukan barang masuk/keluar.
--    Baris inilah yang ditampilkan sebagai kolom "Administrator" di UI.
--
-- 6. RiwayatPasswordEntity: setiap password diganti, simpan hash lama atau hash baru.
--    Validasi: password baru tidak sama dengan hash di riwayat mana pun.
--
-- 7. Foto (produk, paket, profil): simpan PATH berkas di kolom varchar; validasi
--    JPG/PNG maks 2 MB dilakukan backend. Frontend belum mengirim multipart.
--
-- =====================================================================
-- ROLLBACK (hapus semua perubahan patch — data di kolom/tabel baru ikut hilang)
-- =====================================================================
-- ALTER TABLE PesananEntity DROP CONSTRAINT IF EXISTS ck_pesananentity_status;
-- ALTER TABLE PesananEntity ADD CONSTRAINT ck_pesananentity_status CHECK (statusPesanan IN
--   ('Menunggu Pembayaran', 'Diproses', 'Dalam Pengiriman', 'Selesai'));
-- ALTER TABLE ItemKeranjangEntity DROP COLUMN IF EXISTS varianID;
-- ALTER TABLE ItemPesananEntity DROP COLUMN IF EXISTS varianID;
-- ALTER TABLE ProdukEntity DROP COLUMN IF EXISTS ukuran;
-- ALTER TABLE ProdukEntity DROP COLUMN IF EXISTS beratGram;
-- ALTER TABLE MutasiStokEntity DROP COLUMN IF EXISTS dicatatOleh;
-- ALTER TABLE BarangNonPenjualanEntity DROP COLUMN IF EXISTS produkID;
-- ALTER TABLE BarangNonPenjualanEntity DROP COLUMN IF EXISTS dicatatOleh;
-- ALTER TABLE UserEntity DROP COLUMN IF EXISTS fotoProfil;
-- DROP TABLE IF EXISTS RiwayatPasswordEntity, PaketItemEntity, PaketEntity, ProdukVarianEntity;
