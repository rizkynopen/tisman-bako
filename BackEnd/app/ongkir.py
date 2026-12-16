"""Klien RajaOngkir (Komerce) Shipping Cost API v2."""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from . import config

logger = logging.getLogger("tisman.ongkir")

KURIR_KE_KODE = {
    "J&T Reguler": "jnt",
    "JNE Reguler": "jne",
}

_cache: dict[str, tuple[float, Any]] = {}
_TTL_LOKASI = 6 * 60 * 60
_TTL_TARIF = 10 * 60


class OngkirError(Exception):
    """Gangguan API RajaOngkir (jaringan/format/kuota)."""


def _klien() -> httpx.Client:
    return httpx.Client(
        base_url=config.RAJAONGKIR_BASE_URL,
        timeout=15,
        verify=config.HTTP_SSL_VERIFY,
        headers={"key": config.RAJAONGKIR_API_KEY},
    )


def _cari_destinasi(teks: str) -> list[dict]:
    kunci = f"dest:{teks.strip().lower()}"
    tersimpan = _cache.get(kunci)
    if tersimpan and time.monotonic() - tersimpan[0] < _TTL_LOKASI:
        return tersimpan[1]
    try:
        with _klien() as klien:
            r = klien.get(
                "/destination/domestic-destination",
                params={"search": teks, "limit": 50, "offset": 0},
            )
            body = r.json()
    except Exception as exc:  # noqa: BLE001
        raise OngkirError(f"Gagal menghubungi RajaOngkir: {exc}") from exc
    if r.status_code != 200 or not isinstance(body, dict) or not body.get("data"):
        data: list[dict] = []
    else:
        data = [d for d in body["data"] if isinstance(d, dict)]
    _cache[kunci] = (time.monotonic(), data)
    return data


def _pilih_destinasi(kota: str, kode_pos: str) -> int:
    kota = (kota or "").strip()
    kode_pos = (kode_pos or "").strip()
    if not kode_pos and not kota:
        raise OngkirError("Kota/kode pos tujuan kosong.")
    kunci = f"pilih:{kota.lower()}|{kode_pos}"
    tersimpan = _cache.get(kunci)
    if tersimpan and time.monotonic() - tersimpan[0] < _TTL_LOKASI:
        return tersimpan[1]

    kueri_coba = [kode_pos, f"{kota} {kode_pos}".strip(), kota]
    for kueri in kueri_coba:
        if not kueri:
            continue
        hasil = _cari_destinasi(kueri)
        if not hasil:
            continue
        cocok = [
            d
            for d in hasil
            if str(d.get("zip_code", "")).strip() == kode_pos
            and kota.lower() in str(d.get("city_name", "")).lower()
        ]
        if not cocok and kode_pos:
            cocok = [d for d in hasil if str(d.get("zip_code", "")).strip() == kode_pos]
        if not cocok and kota and kueri == kota:
            cocok = [d for d in hasil if kota.lower() in str(d.get("city_name", "")).lower()]
        if cocok:
            try:
                pilihan = int(cocok[0]["id"])
            except (KeyError, TypeError, ValueError) as exc:
                raise OngkirError("Format ID destinasi RajaOngkir tidak valid.") from exc
            _cache[kunci] = (time.monotonic(), pilihan)
            return pilihan
    raise OngkirError(f"Destinasi {kota} {kode_pos} tidak ditemukan di RajaOngkir.")


def _origin_id() -> int:
    if config.RAJAONGKIR_ORIGIN_ID:
        return int(config.RAJAONGKIR_ORIGIN_ID)
    return _pilih_destinasi(config.RAJAONGKIR_ORIGIN_CITY, config.RAJAONGKIR_ORIGIN_POS)


def hitung_tarif_rajaongkir(kurir: str, kota: str, kode_pos: str, berat_gram: int) -> int:
    """Kembalikan tarif kurir (rupiah) dari RajaOngkir; melempar OngkirError."""
    kode_kurir = KURIR_KE_KODE.get(kurir)
    if not kode_kurir:
        raise OngkirError("Kurir tidak dikenal.")
    if berat_gram <= 0:
        raise OngkirError("Berat paket belum diatur.")
    origin = _origin_id()
    destination = _pilih_destinasi(kota, kode_pos)
    kunci = f"tarif:{origin}:{destination}:{kode_kurir}:{berat_gram}"
    tersimpan = _cache.get(kunci)
    if tersimpan and time.monotonic() - tersimpan[0] < _TTL_TARIF:
        return tersimpan[1]
    try:
        with _klien() as klien:
            r = klien.post(
                "/calculate/domestic-cost",
                data={
                    "origin": str(origin),
                    "destination": str(destination),
                    "weight": str(berat_gram),
                    "courier": kode_kurir,
                    "price": "lowest",
                },
            )
            body = r.json()
    except Exception as exc:  # noqa: BLE001
        raise OngkirError(f"Gagal menghubungi RajaOngkir: {exc}") from exc
    if r.status_code != 200 or not isinstance(body, dict):
        raise OngkirError(f"RajaOngkir membalas HTTP {r.status_code}.")
    data = body.get("data") or []
    if not isinstance(data, list) or not data:
        pesan = (body.get("meta") or {}).get("message") or "layanan tidak tersedia"
        raise OngkirError(f"Tarif tidak tersedia: {pesan}")

    layanan = []
    for d in data:
        try:
            biaya = int(float(d.get("cost")))
        except (TypeError, ValueError):
            continue
        if biaya > 0:
            layanan.append((biaya, str(d.get("service") or "")))
    if not layanan:
        raise OngkirError("RajaOngkir tidak mengembalikan tarif.")
    reguler = [x for x in layanan if "REG" in x[1].upper()]
    biaya = min(reguler or layanan, key=lambda x: x[0])[0]
    _cache[kunci] = (time.monotonic(), biaya)
    return biaya


def uji_koneksi() -> str:
    """Cari destinasi contoh untuk memeriksa API key (dipakai manual)."""
    asal = _origin_id()
    return f"RajaOngkir OK, origin id {asal}"
