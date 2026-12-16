"""Data wilayah/kode pos Indonesia (lokal) untuk pencarian dan validasi."""

from __future__ import annotations

import gzip
import json
import re
from functools import lru_cache
from pathlib import Path

_BERKAS = Path(__file__).resolve().parent / "data" / "wilayah_kodepos.json.gz"
_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_POLA_POS = re.compile(r"^\d{5}$")
_PREFIX_KOTA = (
    "kota administrasi ",
    "kabupaten administrasi ",
    "kota ",
    "kabupaten ",
    "kab. ",
    "kab ",
)


def _rapikan(teks: str) -> str:
    return _NON_ALNUM.sub(" ", (teks or "").lower()).strip()


def _rapikan_kota(teks: str) -> str:
    hasil = _rapikan(teks)
    for awalan in _PREFIX_KOTA:
        if hasil.startswith(awalan):
            return hasil[len(awalan) :].strip()
    return hasil


@lru_cache(maxsize=1)
def _data() -> list[dict]:
    with gzip.open(_BERKAS, "rt", encoding="utf-8") as berkas:
        return json.load(berkas)


@lru_cache(maxsize=1)
def _peta_kodepos() -> dict[str, list[dict]]:
    peta: dict[str, list[dict]] = {}
    for baris in _data():
        peta.setdefault(str(baris["kode_pos"]), []).append(baris)
    return peta


def cari(kueri: str = "", batas: int = 10) -> list[dict]:
    """Cari lokasi berdasarkan nama kota/kecamatan/provinsi atau kode pos."""
    q = _rapikan(kueri)
    if len(q) < 2:
        return []
    limit = max(1, min(int(batas or 10), 20))
    token = q.split()
    hasil: list[tuple[int, dict]] = []
    for baris in _data():
        z = str(baris["kode_pos"])
        kota = _rapikan(baris["kota"])
        kec = _rapikan(baris["kecamatan"])
        prov = _rapikan(baris["provinsi"])
        gabungan = f"{prov} {kota} {kec} {z}"
        if not all(t in gabungan for t in token):
            continue
        if q == z:
            skor = 0
        elif z.startswith(q):
            skor = 1
        elif kota.startswith(q):
            skor = 2
        elif kec.startswith(q):
            skor = 3
        else:
            skor = 4
        hasil.append((skor, baris))
    hasil.sort(
        key=lambda x: (
            x[0],
            x[1]["provinsi"],
            x[1]["kota"],
            x[1]["kecamatan"],
            x[1]["kode_pos"],
        )
    )
    return [
        {
            "provinsi": b["provinsi"],
            "kota": b["kota"],
            "kecamatan": b["kecamatan"],
            "kode_pos": b["kode_pos"],
            "label": f"{b['kecamatan']}, {b['kota']}, {b['provinsi']} {b['kode_pos']}",
        }
        for _, b in hasil[:limit]
    ]


def validasi(kota: str, kode_pos: str) -> dict | None:
    """Kembalikan data lokasi bila pasangan kota + kode pos nyata; jika tidak None."""
    pos = (kode_pos or "").strip()
    if not _POLA_POS.match(pos):
        return None
    kota_rapi = _rapikan_kota(kota)
    if not kota_rapi:
        return None
    for baris in _peta_kodepos().get(pos, []):
        if _rapikan_kota(baris["kota"]) == kota_rapi:
            return baris
    return None
