"""Penyimpanan foto: Supabase Storage, dengan fallback folder lokal saat dev."""

from __future__ import annotations

import uuid
from pathlib import Path

import httpx

from . import config

MAKS_BYTES = 2 * 1024 * 1024


class FotoTidakValid(Exception):
    """Berkas bukan JPG/PNG yang valid atau melebihi batas ukuran."""


class GagalUnggah(Exception):
    """Penyimpanan (Supabase/lokal) gagal menyimpan berkas."""


def _deteksi_gambar(data: bytes) -> tuple[str, str] | None:
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png", ".png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg", ".jpg"
    return None


def simpan_foto(data: bytes, content_type: str = "") -> str:
    jenis = _deteksi_gambar(data)
    if jenis is None:
        raise FotoTidakValid("Foto harus berformat JPG/PNG maksimal 2 MB.")
    if len(data) > MAKS_BYTES:
        raise FotoTidakValid("Foto harus berformat JPG/PNG maksimal 2 MB.")
    mime, ext = jenis
    nama = f"produk/{uuid.uuid4().hex}{ext}"

    if config.STORAGE_SUPABASE:
        url = f"{config.SUPABASE_URL}/storage/v1/object/{config.SUPABASE_STORAGE_BUCKET}/{nama}"
        kunci = config.SUPABASE_SERVICE_ROLE_KEY
        if kunci.startswith("sb_publishable_"):
            raise GagalUnggah(
                "Key Supabase yang dipakai adalah Publishable key. Gunakan Secret key untuk backend."
            )
        headers = {"apikey": kunci, "Content-Type": mime}
        # Service role lama berupa JWT (butuh Bearer). Secret key baru
        # (sb_secret_...) bukan JWT sehingga hanya dikirim lewat header apikey.
        if not kunci.startswith("sb_secret_"):
            headers["Authorization"] = f"Bearer {kunci}"
        try:
            with httpx.Client(timeout=30, verify=config.HTTP_SSL_VERIFY) as klien:
                r = klien.post(url, content=data, headers=headers)
        except Exception as exc:  # noqa: BLE001
            raise GagalUnggah(f"Gagal menghubungi Supabase Storage: {exc}") from exc
        if r.status_code not in (200, 201):
            raise GagalUnggah(f"Supabase Storage membalas HTTP {r.status_code}.")
        return f"{config.SUPABASE_URL}/storage/v1/object/public/{config.SUPABASE_STORAGE_BUCKET}/{nama}"

    tujuan = config.UPLOAD_DIR / nama
    try:
        tujuan.parent.mkdir(parents=True, exist_ok=True)
        tujuan.write_bytes(data)
    except OSError as exc:
        raise GagalUnggah("Gagal menyimpan foto ke penyimpanan lokal.") from exc
    return f"/api/uploads/{nama}"
