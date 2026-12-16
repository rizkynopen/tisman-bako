"""Cek koneksi database Supabase dan kelengkapan skema Tisman Bako.

Jalankan dari root proyek memakai virtualenv backend:
    BackEnd\\.venv\\Scripts\\python.exe tools\\cek_koneksi.py

Membaca DATABASE_URL dari BackEnd/.env, lalu memeriksa 18 tabel hasil
SQL awal + patch, serta jumlah baris tabel utama (acuan seed minimal).

Catatan: memakai pg8000 (driver pure-Python); psycopg diblokir kebijakan
Application Control di mesin pengembangan ini. Verifikasi TLS dimatikan
secara default karena jaringan pengembangan memakai intercepting proxy.
"""

from __future__ import annotations

import os
import ssl
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

TABEL_WAJIB = [
    # 12 tabel dari SQL awal
    "userentity", "sessionentity", "otpentity", "alamatentity", "produkentity",
    "keranjangentity", "itemkeranjangentity", "pesananentity", "itempesananentity",
    "pembayaranentity", "barangnonpenjualanentity", "mutasistokentity",
    # 6 tabel dari patch
    "produkvarianentity", "paketentity", "paketitementity",
    "riwayatpasswordentity", "opsikeranjangentity", "opsipesananentity",
]


def baca_env(path: Path) -> dict:
    hasil: dict = {}
    if not path.exists():
        return hasil
    for baris in path.read_text(encoding="utf-8-sig").splitlines():
        baris = baris.strip()
        if not baris or baris.startswith("#") or "=" not in baris:
            continue
        kunci, nilai = baris.split("=", 1)
        hasil[kunci.strip()] = nilai.strip().strip('"').strip("'")
    return hasil


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    env = baca_env(root / "BackEnd" / ".env")
    url = (os.environ.get("DATABASE_URL") or env.get("DATABASE_URL") or "").strip()
    if not url:
        print("DATABASE_URL belum diisi di BackEnd/.env")
        return 1
    if any(x in url for x in ("[YOUR-PASSWORD]", "<password>", "[PASSWORD]")):
        print("DATABASE_URL masih memuat placeholder password.")
        return 1
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]

    try:
        import pg8000
    except ImportError:
        print('Paket pg8000 belum terpasang. Jalankan: BackEnd\\.venv\\Scripts\\python.exe -m pip install "pg8000"')
        return 1

    u = urlsplit(url)
    verify = os.environ.get("DB_SSL_VERIFY", "0").strip().lower() in ("1", "true", "yes")
    ctx = ssl.create_default_context() if verify else ssl._create_unverified_context()
    print(f"Menghubungi {u.hostname} ...")
    try:
        con = pg8000.connect(
            user=unquote(u.username or ""),
            password=unquote(u.password or ""),
            host=u.hostname,
            port=u.port or 5432,
            database=(u.path or "/postgres").lstrip("/") or "postgres",
            ssl_context=ctx,
            timeout=15,
        )
        cur = con.cursor()
        cur.execute("select current_user, current_database()")
        user, db = cur.fetchone()
        print(f"TERHUBUNG. user={user}, database={db}")

        hilang = []
        for tabel in TABEL_WAJIB:
            cur.execute("select to_regclass(%s)", (f"public.{tabel}",))
            if cur.fetchone()[0] is None:
                hilang.append(tabel)
        if hilang:
            print("TABEL BELUM ADA (jalankan SQL awal / patch dulu):")
            for t in hilang:
                print(f"  - {t}")
        else:
            print(f"Semua {len(TABEL_WAJIB)} tabel lengkap.")

        print("Jumlah baris (acuan seed minimal):")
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
        con.close()
        return 3 if hilang else 0
    except Exception as exc:  # noqa: BLE001
        print(f"GAGAL terhubung: {type(exc).__name__}: {exc}")
        print("Petunjuk:")
        print("- Pastikan password database benar dan karakter khusus sudah di-URL-encode.")
        print("- Coba Connection string 'Session pooler' (port 5432).")
        print("- Pastikan project Supabase tidak sedang paused.")
        return 2


if __name__ == "__main__":
    sys.exit(main())
