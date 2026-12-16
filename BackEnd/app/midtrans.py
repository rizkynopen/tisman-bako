"""Klien Midtrans Core API QRIS (sandbox/production)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import logging
from typing import Any

import httpx

from . import config

logger = logging.getLogger("tisman.midtrans")


class MidtransError(Exception):
    """Kegagalan komunikasi/validasi Midtrans."""


def _headers() -> dict[str, str]:
    kunci = base64.b64encode(f"{config.MIDTRANS_SERVER_KEY}:".encode()).decode()
    return {
        "Authorization": f"Basic {kunci}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }


def buat_qris(order_id: str, gross_amount: int) -> dict[str, Any]:
    """Buat transaksi QRIS dan kembalikan respons Midtrans."""
    payload = {
        "payment_type": "qris",
        "transaction_details": {"order_id": order_id, "gross_amount": int(gross_amount)},
        "qris": {"acquirer": "gopay"},
    }
    try:
        with httpx.Client(
            base_url=config.MIDTRANS_BASE_URL,
            timeout=20,
            verify=config.HTTP_SSL_VERIFY,
        ) as klien:
            r = klien.post("/v2/charge", headers=_headers(), json=payload)
            body = r.json()
    except Exception as exc:  # noqa: BLE001
        raise MidtransError(f"Gagal menghubungi Midtrans: {exc}") from exc
    if r.status_code not in (200, 201) or not isinstance(body, dict):
        pesan = (
            body.get("status_message")
            if isinstance(body, dict) and body.get("status_message")
            else f"HTTP {r.status_code}"
        )
        raise MidtransError(f"Midtrans menolak transaksi: {pesan}")
    if body.get("status_code") not in ("200", "201"):
        raise MidtransError(
            f"Midtrans menolak transaksi: {body.get('status_message') or 'tidak diketahui'}"
        )
    return body


def url_qr(body: dict[str, Any]) -> str | None:
    actions = body.get("actions") or []
    if not isinstance(actions, list):
        return None
    peta = {
        str(a.get("name")): str(a.get("url"))
        for a in actions
        if isinstance(a, dict) and a.get("name") and a.get("url")
    }
    return peta.get("generate-qr-code-v2") or peta.get("generate-qr-code") or peta.get(
        "generate-qr-code-v2"
    )


def cek_status(order_id: str) -> dict[str, Any]:
    try:
        with httpx.Client(
            base_url=config.MIDTRANS_BASE_URL,
            timeout=20,
            verify=config.HTTP_SSL_VERIFY,
        ) as klien:
            r = klien.get(f"/v2/{order_id}/status", headers=_headers())
            body = r.json()
    except Exception as exc:  # noqa: BLE001
        raise MidtransError(f"Gagal memeriksa status ke Midtrans: {exc}") from exc
    if r.status_code != 200 or not isinstance(body, dict):
        raise MidtransError(f"Midtrans membalas HTTP {r.status_code}.")
    return body


def batalkan_transaksi(order_id: str) -> None:
    """Void transaksi pending Midtrans (best-effort)."""
    try:
        with httpx.Client(
            base_url=config.MIDTRANS_BASE_URL,
            timeout=15,
            verify=config.HTTP_SSL_VERIFY,
        ) as klien:
            r = klien.post(f"/v2/{order_id}/cancel", headers=_headers())
            logger.info("Midtrans cancel %s -> HTTP %s", order_id, r.status_code)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Gagal cancel Midtrans %s: %s", order_id, exc)


def verifikasi_notifikasi(payload: dict[str, Any]) -> bool:
    """SHA512(order_id + status_code + gross_amount + server_key)."""
    kunci = config.MIDTRANS_SIGNATURE_SECRET_KEY or config.MIDTRANS_SERVER_KEY
    if not kunci:
        return False
    order_id = str(payload.get("order_id") or "")
    status_code = str(payload.get("status_code") or "")
    gross_amount = str(payload.get("gross_amount") or "")
    signature = str(payload.get("signature_key") or "")
    harapan = hashlib.sha512(
        (order_id + status_code + gross_amount + kunci).encode()
    ).hexdigest()
    return hmac.compare_digest(harapan, signature)


def status_lunas(body: dict[str, Any]) -> bool:
    return str(body.get("transaction_status") or "").lower() in ("settlement", "capture")


def status_gagal(body: dict[str, Any]) -> bool:
    return str(body.get("transaction_status") or "").lower() in (
        "expire",
        "cancel",
        "deny",
        "failure",
    )
