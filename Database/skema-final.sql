-- =====================================================================
-- Tisman Bako — SKEMA FINAL (PostgreSQL / Supabase)
-- Dibuat: 16 Desember 2026
--
-- Berkas ini adalah gabungan berurutan dari:
--   1. schema_tisman_bako_final.sql   (12 tabel + constraint + RLS awal)
--   2. patch-skema.sql                (varian, paket, riwayat password, dst.)
--   3. patch-2-opsi-tambahan.sql      (komponen opsional)
--   4. patch-3-rls.sql                (RLS tabel baru)
-- ditambah ekstensi pgcrypto yang dipakai backend untuk hash password/OTP.
--
-- CARA PAKAI (project Supabase BARU / database kosong):
--   1. Buka Supabase -> SQL Editor -> New query.
--   2. Tempel seluruh isi berkas ini -> Run.
--   3. Opsional: jalankan seed-data.sql untuk 2 akun demo + 1 produk tiap
--      kategori + 1 paket.
--
-- JANGAN jalankan berkas ini di database yang tabelnya sudah ada — objek
-- akan bentrok ("already exists"). Untuk project yang sudah berjalan,
-- jalankan berkas patch 1–3 secara terpisah sesuai urutan.
--
-- Catatan: RLS diaktifkan dan hak anon/authenticated dicabut. Backend
-- terhubung langsung ke database sebagai role pemilik tabel (postgres) —
-- jangan memakai anon key untuk backend.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
BEGIN;
-- ---------------------------------------------------------------------
-- 1. UserEntity
-- ---------------------------------------------------------------------
CREATE TABLE UserEntity (
  userID                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  namaLengkap              varchar(100) NOT NULL,
  email                    varchar(254) NOT NULL,
  nomorHp                  varchar(20),                       -- boleh kosong agar akun Administrator bisa dibuat
  passwordHash             text NOT NULL,                     -- simpan hash (Argon2 atau bcrypt), bukan password asli
  usiaTerverifikasi21Plus  boolean NOT NULL DEFAULT false,
  role                     varchar(20) NOT NULL DEFAULT 'Pembeli',   -- [+] dipakai sequence Login
  username                 varchar(50),                       -- [+] Login menerima "Email/Username"
  CONSTRAINT ck_userentity_role   CHECK (role IN ('Pembeli', 'Administrator')),
  CONSTRAINT ck_userentity_usia21 CHECK (role <> 'Pembeli' OR usiaTerverifikasi21Plus)
);
-- Email dan username unik tanpa membedakan huruf besar kecil.
CREATE UNIQUE INDEX uq_userentity_email    ON UserEntity (lower(email));
CREATE UNIQUE INDEX uq_userentity_username ON UserEntity (lower(username)) WHERE username IS NOT NULL;

-- ---------------------------------------------------------------------
-- 2. SessionEntity
-- ---------------------------------------------------------------------
CREATE TABLE SessionEntity (
  sessionID                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  userID                   bigint NOT NULL REFERENCES UserEntity (userID) ON DELETE CASCADE,
  waktuMulai               timestamptz NOT NULL DEFAULT now(),
  waktuKedaluwarsa60Menit  timestamptz NOT NULL DEFAULT (now() + interval '60 minutes'),
  statusAktif              boolean NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------------
-- 3. OtpEntity
-- ---------------------------------------------------------------------
CREATE TABLE OtpEntity (
  otpID                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  userID                   bigint NOT NULL REFERENCES UserEntity (userID) ON DELETE CASCADE,
  kodeOTP                  varchar(100) NOT NULL,             -- isi dengan hash dari kode
  waktuDibuat              timestamptz NOT NULL DEFAULT now(),
  waktuKadaluwarsa3Menit   timestamptz NOT NULL DEFAULT (now() + interval '3 minutes'),
  sudahDigunakan           boolean NOT NULL DEFAULT false,
  CONSTRAINT ck_otpentity_3menit CHECK (waktuKadaluwarsa3Menit = waktuDibuat + interval '3 minutes')
);

-- ---------------------------------------------------------------------
-- 4. AlamatEntity
-- ---------------------------------------------------------------------
CREATE TABLE AlamatEntity (
  alamatID                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  userID                   bigint NOT NULL REFERENCES UserEntity (userID) ON DELETE CASCADE,
  labelAlamat              varchar(50),
  alamatLengkap            text NOT NULL,
  kotaKabupaten            varchar(80),                       -- boleh kosong saat registrasi; wajib terisi saat checkout (cek di backend)
  kodePos                  varchar(10),                       -- idem
  isUtama                  boolean NOT NULL DEFAULT false,
  namaPenerima             varchar(100),                      -- [+]
  nomorHpPenerima          varchar(20)                        -- [+]
);
CREATE UNIQUE INDEX uq_alamatentity_utama ON AlamatEntity (userID) WHERE isUtama;   -- satu alamat utama per pengguna

-- ---------------------------------------------------------------------
-- 5. ProdukEntity
-- ---------------------------------------------------------------------
CREATE TABLE ProdukEntity (
  produkID                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  namaProduk               varchar(150) NOT NULL,
  kategori                 varchar(50) NOT NULL,
  deskripsi                text,
  varianBerat              varchar(30),
  varianRasa               varchar(50),
  hargaSatuan              numeric(12,2) NOT NULL CHECK (hargaSatuan > 0),
  stokTersedia             integer NOT NULL DEFAULT 0 CHECK (stokTersedia >= 0),
  fotoProduk               varchar(255),                      -- [+] path berkas gambar (JPG/PNG maks 2 MB), bukan gambarnya
  isAktif                  boolean NOT NULL DEFAULT true      -- [+] false = nonaktif, tidak tampil di katalog
);
CREATE INDEX ix_produkentity_kategori ON ProdukEntity (kategori) WHERE isAktif;

-- ---------------------------------------------------------------------
-- 6. KeranjangEntity dan ItemKeranjangEntity
-- ---------------------------------------------------------------------
CREATE TABLE KeranjangEntity (
  keranjangID              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  userIDOrSessionID        bigint NOT NULL REFERENCES UserEntity (userID) ON DELETE CASCADE,  -- selalu berisi userID
  CONSTRAINT uq_keranjangentity_user UNIQUE (userIDOrSessionID)    -- satu keranjang per pengguna
);
-- [-] daftarItem dan subtotal tidak dibuat. Subtotal dihitung dengan query (lihat catatan di bawah).

CREATE TABLE ItemKeranjangEntity (                                  -- [+] nama itemKeranjangID dipakai sequence
  itemKeranjangID          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  keranjangID              bigint NOT NULL REFERENCES KeranjangEntity (keranjangID) ON DELETE CASCADE,
  produkID                 bigint NOT NULL REFERENCES ProdukEntity (produkID),
  jumlah                   integer NOT NULL CHECK (jumlah > 0),
  varianBerat              varchar(30),
  varianRasa               varchar(50)
);
CREATE UNIQUE INDEX uq_itemkeranjang_baris
  ON ItemKeranjangEntity (keranjangID, produkID, COALESCE(varianBerat, ''), COALESCE(varianRasa, ''));

-- ---------------------------------------------------------------------
-- 7. PesananEntity dan ItemPesananEntity
-- ---------------------------------------------------------------------
CREATE SEQUENCE seq_transaksi;   -- pembuat nomor otomatis; boleh diganti pembuatan nomor di backend

CREATE TABLE PesananEntity (
  transaksiID              varchar(20) PRIMARY KEY
                           DEFAULT ('TRX-' || to_char(now(), 'YYYY') || lpad(nextval('seq_transaksi')::text, 3, '0')),   -- contoh TRX-2026001
  userID                   bigint NOT NULL REFERENCES UserEntity (userID),
  alamatPengirimanID       bigint NOT NULL REFERENCES AlamatEntity (alamatID),
  kurirDipilih             varchar(60) NOT NULL,
  nomorResi                varchar(60),
  statusPesanan            varchar(30) NOT NULL DEFAULT 'Menunggu Pembayaran',
  totalBayar               numeric(12,2) NOT NULL CHECK (totalBayar >= 0),   -- = jumlah (hargaSatuan x jumlah) item + ongkosKirim
  tanggalTransaksi         timestamptz NOT NULL DEFAULT now(),
  ongkosKirim              numeric(12,2) NOT NULL DEFAULT 0 CHECK (ongkosKirim >= 0),   -- [+]
  tanggalResiDiinput       timestamptz,                                      -- [+] titik awal aturan selesai otomatis 7 hari
  CONSTRAINT ck_pesananentity_status CHECK (statusPesanan IN
    ('Menunggu Pembayaran', 'Diproses', 'Dalam Pengiriman', 'Selesai')),
  CONSTRAINT ck_pesananentity_resi   CHECK ((nomorResi IS NULL) = (tanggalResiDiinput IS NULL)),
  CONSTRAINT ck_pesananentity_kirim  CHECK (statusPesanan NOT IN ('Dalam Pengiriman', 'Selesai') OR nomorResi IS NOT NULL)
);
CREATE INDEX ix_pesananentity_user   ON PesananEntity (userID, tanggalTransaksi DESC);
CREATE INDEX ix_pesananentity_status ON PesananEntity (statusPesanan);

CREATE TABLE ItemPesananEntity (                                    -- [+] isi pesanan; nama dan harga DISALIN saat dipesan
  itemPesananID            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaksiID              varchar(20) NOT NULL REFERENCES PesananEntity (transaksiID) ON DELETE CASCADE,
  produkID                 bigint NOT NULL REFERENCES ProdukEntity (produkID),
  namaProduk               varchar(150) NOT NULL,
  hargaSatuan              numeric(12,2) NOT NULL CHECK (hargaSatuan > 0),
  jumlah                   integer NOT NULL CHECK (jumlah > 0),
  varianBerat              varchar(30),
  varianRasa               varchar(50)
);
CREATE INDEX ix_itempesanan_transaksiid ON ItemPesananEntity (transaksiID);
CREATE INDEX ix_itempesanan_produkid    ON ItemPesananEntity (produkID);

-- ---------------------------------------------------------------------
-- 8. PembayaranEntity
-- ---------------------------------------------------------------------
CREATE TABLE PembayaranEntity (
  pembayaranID             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaksiID              varchar(20) NOT NULL UNIQUE REFERENCES PesananEntity (transaksiID) ON DELETE CASCADE,   -- 1 pesanan : 1 pembayaran
  metodeBayar              varchar(30) NOT NULL DEFAULT 'QRIS',
  kodeQRIS                 text,
  nominalTagihan           numeric(12,2) NOT NULL CHECK (nominalTagihan > 0),     -- harus sama dengan PesananEntity.totalBayar saat dibuat
  batasWaktu15Menit        timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  statusPembayaran         varchar(30) NOT NULL DEFAULT 'Menunggu',
  waktuBayar               timestamptz,                                           -- [+] dasar laporan omset per bulan
  CONSTRAINT ck_pembayaranentity_status CHECK (statusPembayaran IN ('Menunggu', 'Berhasil', 'Kedaluwarsa')),
  CONSTRAINT ck_pembayaranentity_waktu  CHECK ((statusPembayaran = 'Berhasil') = (waktuBayar IS NOT NULL))
);
CREATE INDEX ix_pembayaran_waktubayar ON PembayaranEntity (waktuBayar) WHERE statusPembayaran = 'Berhasil';

-- ---------------------------------------------------------------------
-- 9. BarangNonPenjualanEntity  (tidak punya relasi di diagram)
-- ---------------------------------------------------------------------
CREATE TABLE BarangNonPenjualanEntity (
  barangID                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  namaBarang               varchar(150) NOT NULL,
  jenisBarang              varchar(50) NOT NULL,
  jumlahUnit               integer NOT NULL CHECK (jumlahUnit >= 0),
  kondisiBarang            varchar(50),
  tanggalCatat             timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 10. MutasiStokEntity
-- ---------------------------------------------------------------------
CREATE TABLE MutasiStokEntity (
  mutasiID                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produkID                 bigint NOT NULL REFERENCES ProdukEntity (produkID),
  jenisMutasi              varchar(30) NOT NULL,
  jumlah                   integer NOT NULL CHECK (jumlah > 0),
  tanggalMutasi            timestamptz NOT NULL DEFAULT now(),
  keterangan               text,                              -- untuk 'Keluar non-penjualan' berisi ALASAN (wajib)
  namaPemasok              varchar(100),                      -- [+] wajib untuk 'Masuk'
  CONSTRAINT ck_mutasistokentity_jenis   CHECK (jenisMutasi IN ('Masuk', 'Penjualan', 'Keluar non-penjualan')),
  CONSTRAINT ck_mutasistokentity_pemasok CHECK (jenisMutasi <> 'Masuk' OR namaPemasok IS NOT NULL),
  CONSTRAINT ck_mutasistokentity_alasan  CHECK (jenisMutasi <> 'Keluar non-penjualan' OR length(trim(coalesce(keterangan, ''))) > 0)
);
CREATE INDEX ix_mutasistok_produk_waktu ON MutasiStokEntity (produkID, tanggalMutasi);

CREATE INDEX ix_sessionentity_userid ON SessionEntity (userID) WHERE statusAktif;
CREATE INDEX ix_otpentity_userid     ON OtpEntity (userID, waktuDibuat DESC);
CREATE INDEX ix_alamatentity_userid  ON AlamatEntity (userID);

-- ---------------------------------------------------------------------
-- KHUSUS SUPABASE (otomatis dilewati di PostgreSQL biasa)
-- Supabase membuka tabel di schema public lewat API publik. Tanpa pengaman, siapa pun yang
-- memegang anon key bisa membaca passwordHash dan mengubah data. Bagian ini mengaktifkan
-- Row Level Security dan mencabut hak peran anon dan authenticated. Backend tetap bisa
-- membaca dan menulis karena terhubung langsung ke database dengan akun pemilik tabel.
-- ---------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOR t IN SELECT tablename FROM pg_tables
             WHERE schemaname = 'public'
               AND tablename IN ('userentity','sessionentity','otpentity','alamatentity','produkentity',
                                 'keranjangentity','itemkeranjangentity','pesananentity','itempesananentity',
                                 'pembayaranentity','barangnonpenjualanentity','mutasistokentity')
    LOOP
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
    END LOOP;
    REVOKE ALL ON SEQUENCE public.seq_transaksi FROM anon, authenticated;
    RAISE NOTICE 'Supabase terdeteksi: RLS aktif dan akses anon/authenticated dicabut untuk 12 tabel.';
  END IF;
END
$$;

COMMIT;

-- =====================================================================
-- CATATAN UNTUK PROGRAMMER BACKEND
-- =====================================================================
-- 1. Database TIDAK mengubah stok sendiri. Sesuai method ProdukEntity.tambahStok() dan
--    kurangiStok(), backend yang memperbarui ProdukEntity.stokTersedia DAN menulis
--    MutasiStokEntity, dalam SATU transaksi. Jika stok akan negatif, database menolak
--    (CHECK stokTersedia >= 0) dan seluruh transaksi harus dibatalkan.
--
-- 2. Nilai tetap yang dipakai:
--      role             : 'Pembeli' | 'Administrator'
--      statusPesanan    : 'Menunggu Pembayaran' | 'Diproses' | 'Dalam Pengiriman' | 'Selesai'
--      statusPembayaran : 'Menunggu' | 'Berhasil' | 'Kedaluwarsa'
--      jenisMutasi      : 'Masuk' | 'Penjualan' | 'Keluar non-penjualan'
--
-- 3. Subtotal keranjang (pengganti kolom subtotal):
--      SELECT SUM(p.hargaSatuan * i.jumlah) FROM KeranjangEntity k
--      JOIN ItemKeranjangEntity i USING (keranjangID) JOIN ProdukEntity p USING (produkID)
--      WHERE k.userIDOrSessionID = :userID;
--
-- 4. CHECKOUT (satu transaksi): (a) INSERT PesananEntity (totalBayar = subtotal + ongkosKirim)
--    RETURNING transaksiID; (b) salin item keranjang ke ItemPesananEntity dengan namaProduk
--    dan hargaSatuan SAAT ITU; (c) kosongkan ItemKeranjangEntity milik pengguna;
--    (d) INSERT PembayaranEntity (nominalTagihan = totalBayar).
--
-- 5. PEMBAYARAN BERHASIL (satu transaksi): UPDATE PembayaranEntity SET statusPembayaran='Berhasil',
--    waktuBayar=now(); UPDATE PesananEntity SET statusPesanan='Diproses'; untuk tiap item:
--    kurangi stokTersedia dan INSERT MutasiStokEntity (jenisMutasi 'Penjualan').
--
-- 6. ADMIN INPUT RESI: UPDATE PesananEntity SET nomorResi=:resi, tanggalResiDiinput=now(),
--    statusPesanan='Dalam Pengiriman'.
--
-- 7. SELESAI OTOMATIS 7 HARI (jalankan berkala atau saat daftar pesanan dibuka):
--      UPDATE PesananEntity SET statusPesanan='Selesai'
--      WHERE statusPesanan='Dalam Pengiriman' AND tanggalResiDiinput <= now() - interval '7 days';
--
-- 8. LAPORAN OMSET BULANAN (harga barang saja, tanpa ongkos kirim):
--      SELECT date_trunc('month', pb.waktuBayar)::date AS bulan, sum(ip.hargaSatuan*ip.jumlah) AS omset
--      FROM PembayaranEntity pb JOIN ItemPesananEntity ip USING (transaksiID)
--      WHERE pb.statusPembayaran='Berhasil' GROUP BY 1 ORDER BY 1;
--
-- 9. Login: bandingkan email atau username dengan lower(...) karena unik tanpa membedakan huruf.
--    Akun Administrator perlu email (Lupa Password mengirim OTP ke email).
--
-- 10. Produk yang sudah punya riwayat tidak bisa dihapus (foreign key menolak). Nonaktifkan
--     dengan isAktif = false. Alamat yang sudah dipakai pesanan sebaiknya tidak diubah isinya;
--     buat alamat baru agar riwayat pesanan tidak berubah.
--
-- 11. SUPABASE: backend memakai connection string database (Dashboard > Connect), bukan anon key.
--     Jangan menaruh password database, service_role key, atau anon key di aplikasi frontend.
--     Backend yang terhubung sebagai pemilik tabel (akun postgres) tidak terhalang RLS.
--
-- 12. Password dan kodeOTP: simpan HASH. Batas 60 menit sesi, 3 menit OTP, 15 menit QRIS dicek backend
--     terhadap kolom waktu yang sudah tersedia.

-- =====================================================================
-- ULANGI DARI AWAL (hanya bila ingin menghapus semua tabel dan data)
-- =====================================================================
-- DROP TABLE IF EXISTS MutasiStokEntity, BarangNonPenjualanEntity, PembayaranEntity,
--   ItemPesananEntity, PesananEntity, ItemKeranjangEntity, KeranjangEntity, ProdukEntity,
--   AlamatEntity, OtpEntity, SessionEntity, UserEntity CASCADE;
-- DROP SEQUENCE IF EXISTS seq_transaksi;

-- =====================================================================
-- Tisman Bako â€” Patch skema untuk melengkapi SQL awal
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
--    (dipakai kartu katalog, keranjang, pesanan â€” id itu yang dikirim frontend).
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
--    Frontend saat ini mengirim varian_id: null di POST /checkout/pesanan â€”
--    perlu diperbaiki agar varianID ikut terkirim.
--
-- 4. PEMBATALAN OTOMATIS 15 MENIT
--    Job backend: PesananEntity yang statusPesanan = 'Menunggu Pembayaran'
--    dan PembayaranEntity.batasWaktu15Menit sudah lewat â†’ ubah statusPembayaran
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
-- ROLLBACK (hapus semua perubahan patch â€” data di kolom/tabel baru ikut hilang)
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

-- =====================================================================
-- Tisman Bako â€” Patch skema 2: komponen tambahan opsional (opsiTambahan)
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
-- 6. Opsi memakai ProdukEntity biasa (Papir Reguler, Filter Karbon) â€”
--    tidak perlu tabel terpisah untuk daftar master opsi.
--
-- ROLLBACK:
-- DROP TABLE IF EXISTS OpsiPesananEntity, OpsiKeranjangEntity;

-- =====================================================================
-- Tisman Bako â€” Patch 3: RLS untuk tabel-tabel baru
-- Dibuat: 16 Desember 2026
-- Jalankan di: Supabase -> SQL Editor -> New query -> Run
-- Prasyarat: patch-skema.sql dan patch-2-opsi-tambahan.sql sudah dijalankan.
--
-- Kenapa perlu:
--   SQL awal temanmu mengaktifkan RLS + mencabut hak anon/authenticated
--   pada 12 tabel lama. Patch kita menambah 6 tabel baru
--   (ProdukVarianEntity, PaketEntity, PaketItemEntity,
--    RiwayatPasswordEntity, OpsiKeranjangEntity, OpsiPesananEntity)
--   yang belum ikut diatur. Patch ini menyamakannya.
--
-- Aman dijalankan berulang. Backend tetap memakai koneksi database
-- (role postgres pemilik tabel) â€” perintah ini tidak mengganggu backend.
-- =====================================================================

DO $$
DECLARE
  tbl text;
  seq text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'paketentity', 'paketitementity', 'produkvarianentity',
      'riwayatpasswordentity', 'opsikeranjangentity', 'opsipesananentity'
    ] LOOP
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl);

      -- Cabut juga hak atas sequence identity milik tabel baru
      FOR seq IN
        SELECT pg_get_serial_sequence('public.' || tbl, a.attname)
        FROM pg_attribute a
        WHERE a.attrelid = to_regclass('public.' || tbl)
          AND a.attidentity IN ('a', 'd')
      LOOP
        IF seq IS NOT NULL THEN
          EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM anon, authenticated', seq);
        END IF;
      END LOOP;
    END LOOP;
  END IF;
END $$;

-- =====================================================================
-- VERIFIKASI (jalankan manual setelah patch):
--   SELECT tablename, rowsecurity
--   FROM pg_tables
--   WHERE schemaname = 'public'
--   ORDER BY tablename;
--
-- Hasil yang diharapkan: rowsecurity = true untuk 18 tabel
-- (12 tabel lama + 6 tabel baru).
--
-- Catatan:
--   - RLS tanpa policy = tidak ada akses dari anon/authenticated,
--     sedangkan pemilik tabel (postgres) dan backend tetap bisa.
--   - Jangan memakai anon key Supabase untuk koneksi backend;
--     pakai connection string database (Project Settings -> Database).
-- =====================================================================

