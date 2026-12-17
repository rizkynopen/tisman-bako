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

# Email (SMTP). Kosongkan SMTP_HOST untuk mode pengembangan: kode OTP dicetak
# ke log server. Dengan Gmail: smtp.gmail.com:587 + App Password.
SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587") or 587)
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASS = os.getenv("SMTP_PASS", "")
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", "").strip()
SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "Tisman Bako").strip()
SMTP_USE_SSL = os.getenv("SMTP_USE_SSL", "0").strip().lower() in ("1", "true", "yes")
SMTP_AKTIF = bool(SMTP_HOST and SMTP_FROM_EMAIL)

# Brevo Email API (HTTPS). Railway Free/Trial/Hobby memblokir SMTP keluar;
# API HTTPS tetap bisa dipakai di semua paket.
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
BREVO_API_URL = os.getenv("BREVO_API_URL", "https://api.brevo.com/v3/smtp/email").rstrip("/")
EMAIL_AKTIF = bool(BREVO_API_KEY or SMTP_AKTIF)

# RajaOngkir (Komerce) Shipping Cost API. Starter gratis 100 hit/hari.
# API ini selalu live (tidak punya sandbox); bila key kosong, ongkir memakai
# tabel zona D9 sebagai fallback.
RAJAONGKIR_API_KEY = os.getenv("RAJAONGKIR_API_KEY", "").strip()
RAJAONGKIR_BASE_URL = os.getenv(
    "RAJAONGKIR_BASE_URL", "https://rajaongkir.komerce.id/api/v1"
).rstrip("/")
RAJAONGKIR_ORIGIN_ID = os.getenv("RAJAONGKIR_ORIGIN_ID", "").strip()
RAJAONGKIR_ORIGIN_CITY = os.getenv("RAJAONGKIR_ORIGIN_CITY", "Pekanbaru").strip()
RAJAONGKIR_ORIGIN_POS = os.getenv("RAJAONGKIR_ORIGIN_POS", "28261").strip()
RAJAONGKIR_AKTIF = bool(RAJAONGKIR_API_KEY)

# Supabase Storage (foto produk/paket). Bila kosong, foto disimpan ke folder
# lokal BackEnd/uploads dan disajikan lewat /api/uploads (fallback pengembangan).
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
SUPABASE_STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "foto-produk").strip()
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
STORAGE_SUPABASE = bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)

# Midtrans (QRIS). Tanpa MIDTRANS_SERVER_KEY, aplikasi memakai konfirmasi
# pembayaran mode pengembangan (kode QRIS lokal) agar flow tetap bisa diuji.
MIDTRANS_SERVER_KEY = os.getenv("MIDTRANS_SERVER_KEY", "").strip()
MIDTRANS_SIGNATURE_SECRET_KEY = os.getenv("MIDTRANS_SIGNATURE_SECRET_KEY", "").strip()
MIDTRANS_CLIENT_KEY = os.getenv("MIDTRANS_CLIENT_KEY", "").strip()
MIDTRANS_IS_PRODUCTION = os.getenv("MIDTRANS_IS_PRODUCTION", "0").strip().lower() in (
    "1",
    "true",
    "yes",
)
MIDTRANS_BASE_URL = os.getenv(
    "MIDTRANS_BASE_URL",
    "https://api.midtrans.com" if MIDTRANS_IS_PRODUCTION else "https://api.sandbox.midtrans.com",
).rstrip("/")
MIDTRANS_AKTIF = bool(MIDTRANS_SERVER_KEY)

# Verifikasi TLS untuk panggilan HTTP keluar (RajaOngkir/Midtrans). Default
# memverifikasi di produksi, dan mengikuti DB_SSL_VERIFY di pengembangan.
HTTP_SSL_VERIFY = os.getenv(
    "HTTP_SSL_VERIFY", "1" if APP_ENV == "production" else os.getenv("DB_SSL_VERIFY", "0")
).strip().lower() in ("1", "true", "yes")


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
