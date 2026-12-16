-- =====================================================================
-- Tisman Bako — Patch 3: RLS untuk tabel-tabel baru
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
-- (role postgres pemilik tabel) — perintah ini tidak mengganggu backend.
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
