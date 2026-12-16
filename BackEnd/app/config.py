"""Konfigurasi aplikasi: membaca BackEnd/.env dan variabel lingkungan."""

from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import unquote, urlsplit

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
APP_ENV = os.getenv("APP_ENV", "development").strip().lower()

COOKIE_NAME = os.getenv("SESSION_COOKIE", "tisman_session")
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "0").strip().lower() in ("1", "true", "yes")
SESSION_MINUTES = 60

# Verifikasi sertifikat TLS. Di jaringan dengan intercepting proxy (seperti mesin
# pengembangan ini) verifikasi gagal, jadi default dev memakai SSL tanpa verifikasi.
# Set DB_SSL_VERIFY=1 di produksi.
DB_SSL_VERIFY = os.getenv("DB_SSL_VERIFY", "0").strip().lower() in ("1", "true", "yes")

# Pool koneksi: hindari handshake TLS+auth (±2-3 dtk) ke Supabase tiap request.
DB_POOL_SIZE = int(os.getenv("DB_POOL_SIZE", "5"))
# Koneksi yang idle lebih lama dari ini dicek dulu sebelum dipakai ulang.
DB_IDLE_CHECK_SECONDS = float(os.getenv("DB_IDLE_CHECK_SECONDS", "45"))
# Cache untuk endpoint publik (beranda/katalog/paket); dibuang setiap data berubah.
PUBLIC_CACHE_TTL = float(os.getenv("PUBLIC_CACHE_TTL", "60"))

# Opsional: paksa kode OTP tertentu untuk pengujian. Kosong = kode acak 6 digit
# (kode tetap dicetak ke log server selama pengiriman email belum dihubungkan).
OTP_DEV_CODE = os.getenv("OTP_DEV_CODE", "")

SECRET_KEY = os.getenv("SECRET_KEY", "tisman-bako-dev-secret-change-me")


def bagian_database() -> dict:
    """Pecah DATABASE_URL menjadi parameter koneksi pg8000."""
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL belum diisi di BackEnd/.env")
    url = urlsplit(DATABASE_URL)
    if url.scheme not in ("postgres", "postgresql"):
        raise RuntimeError("DATABASE_URL harus diawali postgresql://")
    if not url.hostname:
        raise RuntimeError("DATABASE_URL tidak memuat host database")
    return {
        "user": unquote(url.username or ""),
        "password": unquote(url.password or ""),
        "host": url.hostname,
        "port": url.port or 5432,
        "database": (url.path or "/postgres").lstrip("/") or "postgres",
    }
