"""Pengiriman email transaksional (OTP) melalui SMTP."""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

import httpx

from . import config
from .tls import konteks_tls

logger = logging.getLogger("tisman.email")
JUDUL_OTP = "Kode OTP Lupa Password Tisman Bako"


def _isi_otp(nama: str, kode: str) -> str:
    return "\n".join(
        [
            f"Halo {nama or 'Pelanggan'},",
            "",
            f"Kode OTP lupa password Tisman Bako Anda: {kode}",
            "Kode ini berlaku selama 3 menit dan hanya dapat digunakan sekali.",
            "",
            "Jika Anda tidak meminta lupa password, abaikan email ini.",
            "",
            "Salam,",
            "Tisman Bako",
        ]
    )


def _kirim_lewat_brevo(tujuan: str, nama: str, kode: str) -> None:
    if not config.SMTP_FROM_EMAIL:
        raise RuntimeError("Alamat pengirim email belum diisi.")
    payload = {
        "sender": {"name": config.SMTP_FROM_NAME, "email": config.SMTP_FROM_EMAIL},
        "to": [{"email": tujuan, "name": nama or tujuan}],
        "subject": JUDUL_OTP,
        "textContent": _isi_otp(nama, kode),
    }
    headers = {"api-key": config.BREVO_API_KEY, "accept": "application/json"}
    try:
        with httpx.Client(timeout=15, verify=config.HTTP_SSL_VERIFY) as klien:
            respon = klien.post(config.BREVO_API_URL, json=payload, headers=headers)
    except httpx.HTTPError as exc:
        raise RuntimeError("Gagal menghubungi layanan email Brevo.") from exc
    if respon.status_code >= 300:
        logger.error("Brevo menolak email OTP: %s %s", respon.status_code, respon.text[:300])
        raise RuntimeError("Layanan email Brevo menolak mengirim OTP.")


def kirim_email_otp(tujuan: str, nama: str, kode: str) -> None:
    """Kirim kode OTP 6 digit. Melempar exception bila SMTP gagal."""
    pengirim = config.SMTP_FROM_EMAIL
    if config.BREVO_API_KEY:
        _kirim_lewat_brevo(tujuan, nama, kode)
        logger.info("Email OTP terkirim via Brevo ke %s", tujuan)
        return

    pesan = EmailMessage()
    pesan["Subject"] = JUDUL_OTP
    pesan["From"] = f"{config.SMTP_FROM_NAME} <{pengirim}>"
    pesan["To"] = tujuan
    pesan.set_content(_isi_otp(nama, kode))

    konteks = konteks_tls()
    if config.SMTP_USE_SSL:
        with smtplib.SMTP_SSL(
            config.SMTP_HOST, config.SMTP_PORT, timeout=15, context=konteks
        ) as smtp:
            if config.SMTP_USER:
                smtp.login(config.SMTP_USER, config.SMTP_PASS)
            smtp.send_message(pesan)
    else:
        with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=15) as smtp:
            smtp.ehlo()
            smtp.starttls(context=konteks)
            smtp.ehlo()
            if config.SMTP_USER:
                smtp.login(config.SMTP_USER, config.SMTP_PASS)
            smtp.send_message(pesan)
    logger.info("Email OTP terkirim via SMTP ke %s", tujuan)


def uji_koneksi() -> None:
    """Login/logout SMTP tanpa mengirim email (untuk pemeriksaan konfigurasi)."""
    if config.BREVO_API_KEY:
        try:
            with httpx.Client(timeout=15, verify=config.HTTP_SSL_VERIFY) as klien:
                respon = klien.get(
                    "https://api.brevo.com/v3/account",
                    headers={"api-key": config.BREVO_API_KEY, "accept": "application/json"},
                )
        except httpx.HTTPError as exc:
            raise RuntimeError("Gagal menghubungi layanan email Brevo.") from exc
        if respon.status_code >= 300:
            raise RuntimeError("API key Brevo tidak valid atau akun belum aktif.")
        return
    konteks = konteks_tls()
    if config.SMTP_USE_SSL:
        smtp_cls = smtplib.SMTP_SSL
        args = (config.SMTP_HOST, config.SMTP_PORT)
        kwargs = {"timeout": 15, "context": konteks}
    else:
        smtp_cls = smtplib.SMTP
        args = (config.SMTP_HOST, config.SMTP_PORT)
        kwargs = {"timeout": 15}
    with smtp_cls(*args, **kwargs) as smtp:
        if not config.SMTP_USE_SSL:
            smtp.ehlo()
            smtp.starttls(context=konteks)
            smtp.ehlo()
        if config.SMTP_USER:
            smtp.login(config.SMTP_USER, config.SMTP_PASS)
