-- =====================================================================
-- Tisman Bako — Patch skema 2: komponen tambahan opsional (opsiTambahan)
-- Dibuat: 16 Desember 2026
-- Jalankan di: Supabase -> SQL Editor -> New query -> Run
-- Prasyarat: patch-skema.sql sudah dijalankan.
--
-- Dasar:
--   - Use case Keranjang & Beli Sekarang: "komponen tambahan opsional
--     (Papir Reguler, Filter Karbon)"
--   - Sequence: klikTambahKeKeranjang(idProduk, varian, opsiTambahan, jumlah)
--   - UITismanBako.md: checkbox "Komponen opsional: Papir Reguler + Rp12.000,
--     Filter Karbon + Rp15.000"
--
-- Model:
--   OpsiKeranjangEntity : pilihan opsi yang menempel pada satu baris keranjang.
--   OpsiPesananEntity   : salinan snapshot (nama & harga) saat pesanan dibuat.
-- Satu baris item (keranjang/pesanan) bisa punya 0..* opsi.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS OpsiKeranjangEntity (
  opsiKeranjangID  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  itemKeranjangID  bigint NOT NULL REFERENCES ItemKeranjangEntity (itemKeranjangID) ON DELETE CASCADE,
  produkID         bigint NOT NULL REFERENCES ProdukEntity (produkID),
  jumlah           integer NOT NULL CHECK (jumlah > 0),
  CONSTRAINT uq_opsikeranjang_item_produk UNIQUE (itemKeranjangID, produkID)
);
CREATE INDEX IF NOT EXISTS ix_opsikeranjang_produkid ON OpsiKeranjangEntity (produkID);

CREATE TABLE IF NOT EXISTS OpsiPesananEntity (
  opsiPesananID  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  itemPesananID  bigint NOT NULL REFERENCES ItemPesananEntity (itemPesananID) ON DELETE CASCADE,
  produkID       bigint NOT NULL REFERENCES ProdukEntity (produkID),
  namaProduk     varchar(150) NOT NULL,               -- snapshot
  hargaSatuan    numeric(12,2) NOT NULL CHECK (hargaSatuan > 0),  -- snapshot
  jumlah         integer NOT NULL CHECK (jumlah > 0),
  CONSTRAINT uq_opsipesanan_item_produk UNIQUE (itemPesananID, produkID)
);
CREATE INDEX IF NOT EXISTS ix_opsipesanan_produkid ON OpsiPesananEntity (produkID);

COMMIT;

-- =====================================================================
-- CATATAN UNTUK BACKEND SETELAH PATCH 2
-- =====================================================================
-- 1. Saat menambah item ke keranjang, simpan juga pilihan opsiTambahan
--    ke OpsiKeranjangEntity (jumlah biasanya 1).
-- 2. Saat checkout (dari keranjang atau Beli Sekarang), salin opsi ke
--    OpsiPesananEntity dengan namaProduk & hargaSatuan saat itu (snapshot).
-- 3. Subtotal item = hargaSatuan item x jumlah
--                    + SUM(hargaSatuan opsi x jumlah opsi).
--    totalBayar = subtotal seluruh item + ongkosKirim.
-- 4. Saat pembayaran berhasil, potong stok tiap opsi (seperti item utama)
--    dan catat MutasiStokEntity jenis 'Penjualan'.
-- 5. Saat item keranjang dihapus, opsi ikut terhapus (ON DELETE CASCADE).
-- 6. Opsi memakai ProdukEntity biasa (Papir Reguler, Filter Karbon) —
--    tidak perlu tabel terpisah untuk daftar master opsi.
--
-- ROLLBACK:
-- DROP TABLE IF EXISTS OpsiPesananEntity, OpsiKeranjangEntity;
