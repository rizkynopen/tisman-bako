"""Cek koneksi database Supabase dan kelengkapan skema Tisman Bako.

Jalankan dari root proyek:
    python tools/cek_koneksi.py

Membutuhkan paket psycopg (pasang sekali):
    python -m pip install "psycopg[binary]"

Cara kerja:
- Membaca DATABASE_URL dari BackEnd/.env (atau environment variable DATABASE_URL).
- Menyambung ke database, lalu memeriksa tabel hasil SQL awal + patch.
- Menampilkan jumlah baris tabel utama untuk memastikan seed sudah dijalankan.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

TABEL_WAJIB = [
    # 12 tabel dari SQL awal
    "userentity", "sessionentity", "otpentity", "alamatentity", "produkentity",
    "keranjangentity", "itemkeranjangentity", "pesananentity", "itempesananentity",
    "pembayaranentity", "barangnonpenjualanentity", "mutasistokentity",
    # 6 tabel dari patch
    "produkvarianentity", "paketentity", "paketitementity",
    "riwayatpasswordentity", "opsikeranjangentity", "opsipesananentity",
]


def baca_database_url(env_path: Path) -> str | None:
    if os.environ.get("DATABASE_URL"):
        return os.environ["DATABASE_URL"].strip()
    if not env_path.exists():
        return None
    for baris in env_path.read_text(encoding="utf-8-sig").splitlines():
        baris = baris.strip()
        if not baris or baris.startswith("#") or "=" not in baris:
            continue
        kunci, nilai = baris.split("=", 1)
        if kunci.strip() == "DATABASE_URL":
            return nilai.strip().strip('"').strip("'")
    return None


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    env_path = root / "BackEnd" / ".env"
    url = baca_database_url(env_path)

    if not url:
        print("DATABASE_URL tidak ditemukan / masih kosong.")
        print(f"Buka {env_path} lalu isi:")
        print("  DATABASE_URL=postgresql://...")
        return 1

    if "[YOUR-PASSWORD]" in url or "<password>" in url or "[PASSWORD]" in url:
        print("DATABASE_URL masih memuat placeholder password — ganti dengan password asli yang sudah di-URL-encode.")
        return 1

    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]

    try:
        from psycopg import connect
    except ImportError:
        print('Paket psycopg belum terpasang. Jalankan: python -m pip install "psycopg[binary]"')
        return 1

    host = urlsplit(url).hostname
    print(f"Menghubungi {host} ...")
    try:
        with connect(url, connect_timeout=15) as con:
            with con.cursor() as cur:
                cur.execute("select current_user, current_database()")
                user, db = cur.fetchone()
                print(f"TERHUBUNG. user={user}, database={db}")

                cur.execute(
                    "select to_regclass('public.' || name) from unnest(%s::text[]) as name",
                    (TABEL_WAJIB,),
                )
                ada = [row[0] for row in cur.fetchall()]
                hilang = [t for t, r in zip(TABEL_WAJIB, ada) if r is None]
                if hilang:
                    print("TABEL BELUM ADA (jalankan SQL awal / patch dulu):")
                    for t in hilang:
                        print(f"  - {t}")
                else:
                    print(f"Semua {len(TABEL_WAJIB)} tabel lengkap.")

                print("Jumlah baris (seed minimal):")
                for tabel, harapan in (
                    ("userentity", 2),
                    ("produkentity", 5),
                    ("paketentity", 1),
                    ("produkvarianentity", 4),
                    ("pesananentity", 0),
                    ("mutasistokentity", 0),
                ):
                    cur.execute(f"select count(*) from {tabel}")
                    jumlah = cur.fetchone()[0]
                    tanda = "OK" if jumlah == harapan else f"(acuan seed: {harapan})"
                    print(f"  {tabel:<22} {jumlah:>4}   {tanda}")

                if hilang:
                    return 3
    except Exception as error:  # noqa: BLE001
        print(f"GAGAL terhubung: {type(error).__name__}: {error}")
        print("Petunjuk:")
        print("- Pastikan password database benar dan karakter khusus sudah di-URL-encode.")
        print("- Coba Connection string 'Session pooler' (port 5432).")
        print("- Pastikan project Supabase tidak sedang paused.")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
