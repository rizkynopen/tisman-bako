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
