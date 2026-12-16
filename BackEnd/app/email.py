"""Pengiriman email transaksional (OTP) melalui SMTP."""

from __future__ import annotations

import logging
import smtplib
import ssl
from email.message import EmailMessage

from . import config

logger = logging.getLogger("tisman.email")


def kirim_email_otp(tujuan: str, nama: str, kode: str) -> None:
    """Kirim kode OTP 6 digit. Melempar exception bila SMTP gagal."""
    pengirim = config.SMTP_FROM_EMAIL
    pesan = EmailMessage()
    pesan["Subject"] = "Kode OTP Lupa Password Tisman Bako"
    pesan["From"] = f"{config.SMTP_FROM_NAME} <{pengirim}>"
    pesan["To"] = tujuan
    pesan.set_content(
        "\n".join(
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
    )

    konteks = ssl.create_default_context()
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
    logger.info("Email OTP terkirim ke %s", tujuan)


def uji_koneksi() -> None:
    """Login/logout SMTP tanpa mengirim email (untuk pemeriksaan konfigurasi)."""
    konteks = ssl.create_default_context()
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
