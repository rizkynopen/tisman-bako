"""Mapper baris database -> bentuk JSON yang dipakai frontend."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

KATEGORI = ("Tembakau", "Papir", "Filter", "Aksesori", "Paket")

FOTO_KATEGORI = {
    "Tembakau": "/img/kategori/tembakau.svg",
    "Papir": "/img/kategori/papir.svg",
    "Filter": "/img/kategori/filter.svg",
    "Aksesori": "/img/kategori/aksesori.svg",
    "Paket": "/img/kategori/paket.svg",
}
FOTO_PLACEHOLDER = FOTO_KATEGORI["Tembakau"]

PRODUK_SELECT = """
SELECT p.produkid AS id, p.namaproduk AS nama, p.kategori, p.deskripsi, p.ukuran,
       p.hargasatuan AS harga, p.stoktersedia AS stok, p.fotoproduk AS foto,
       p.isaktif AS aktif, p.beratgram AS berat_gram
FROM produkentity p
"""


def angka(nilai: Any) -> Any:
    if isinstance(nilai, Decimal):
        return int(nilai) if nilai == nilai.to_integral_value() else float(nilai)
    return nilai


def status_stok(stok: int) -> str:
    if stok <= 0:
        return "habis"
    if stok <= 5:
        return "menipis"
    return "tersedia"


def foto_atau_default(foto: str | None, kategori: str) -> str:
    return foto or FOTO_KATEGORI.get(kategori, FOTO_PLACEHOLDER)


def iso(nilai: Any) -> Any:
    if nilai is None:
        return None
    if hasattr(nilai, "isoformat"):
        return nilai.isoformat()
    return nilai


def muat_varian(con) -> dict[int, list[dict]]:
    from .db import fetch_rows

    rows = fetch_rows(
        con,
        """
        SELECT varianid AS id, produkid AS produk_id, berat, rasa, harga, stok
        FROM produkvarianentity
        WHERE isaktif = true
        ORDER BY varianid
        """,
    )
    hasil: dict[int, list[dict]] = {}
    for r in rows:
        hasil.setdefault(int(r["produk_id"]), []).append(r)
    return hasil


def produk_json(r: dict, semua_varian: dict[int, list[dict]] | None = None) -> dict:
    stok = int(r["stok"])
    kategori = r["kategori"]
    data = {
        "id": int(r["id"]),
        "nama": r["nama"],
        "kategori": kategori,
        "deskripsi": r.get("deskripsi") or "",
        "ukuran": r.get("ukuran") or "",
        "harga": angka(r["harga"]),
        "stok": stok,
        "status_stok": status_stok(stok),
        "foto": foto_atau_default(r.get("foto"), kategori),
        "berat_gram": int(r["berat_gram"]) if r.get("berat_gram") is not None else None,
        "varian": [
            {
                "id": int(v["id"]),
                "berat": v["berat"] or "",
                "rasa": v["rasa"] or "",
                "harga": angka(v["harga"]),
                "stok": int(v["stok"]),
            }
            for v in (semua_varian or {}).get(int(r["id"]), [])
        ],
    }
    if "aktif" in r and r["aktif"] is not None:
        data["is_aktif"] = bool(r["aktif"])
    return data


def produk_dari_baris(con, baris: list[dict]) -> list[dict]:
    semua_varian = muat_varian(con)
    return [produk_json(r, semua_varian) for r in baris]


def daftar_paket(con, kondisi: str = "", params: tuple = ()) -> list[dict]:
    """Ambil paket + rincian item; stok & harga normal dihitung."""
    from .db import fetch_rows

    pk = fetch_rows(
        con,
        f"""
        SELECT pk.paketid AS id, pk.produkid AS produk_id, pk.namapaket AS nama,
               pk.deskripsi, pk.hargapaket AS harga_paket, pk.fotopaket AS foto,
               pk.tampildiberanda AS tampil_beranda, pk.isaktif AS aktif,
               p.beratgram AS berat_gram
        FROM paketentity pk
        JOIN produkentity p ON p.produkid = pk.produkid
        {kondisi}
        ORDER BY pk.paketid
        """,
        params,
    )
    if not pk:
        return []
    ids = [int(r["id"]) for r in pk]
    ph = ",".join(["%s"] * len(ids))
    items = fetch_rows(
        con,
        f"""
        SELECT pi.paketid, pi.jumlah, pr.namaproduk, pr.hargasatuan, pr.stoktersedia
        FROM paketitementity pi
        JOIN produkentity pr ON pr.produkid = pi.produkid
        WHERE pi.paketid IN ({ph})
        ORDER BY pi.paketitemid
        """,
        tuple(ids),
    )
    per: dict[int, list[dict]] = {}
    for it in items:
        per.setdefault(int(it["paketid"]), []).append(it)
    hasil: list[dict] = []
    for r in pk:
        rincian = per.get(int(r["id"]), [])
        harga_normal = sum(angka(i["hargasatuan"]) * int(i["jumlah"]) for i in rincian)
        stok_paket: int | None = None
        for i in rincian:
            jumlah = int(i["jumlah"])
            if jumlah > 0:
                calon = int(i["stoktersedia"]) // jumlah
                stok_paket = calon if stok_paket is None else min(stok_paket, calon)
        hasil.append(
            {
                "id": int(r["id"]),
                "produk_id": int(r["produk_id"]),
                "nama": r["nama"],
                "deskripsi": r["deskripsi"] or "",
                "harga_normal": angka(harga_normal),
                "harga_paket": angka(r["harga_paket"]),
                "stok": stok_paket or 0,
                "tampil_beranda": bool(r["tampil_beranda"]),
                "foto": r["foto"] or FOTO_KATEGORI["Paket"],
                "berat_gram": int(r["berat_gram"]) if r.get("berat_gram") is not None else None,
                "item": [{"nama": i["namaproduk"], "qty": int(i["jumlah"])} for i in rincian],
                "aktif": bool(r["aktif"]),
            }
        )
    return hasil


def alamat_utama_teks(con, user_id: int) -> str | None:
    from .db import fetch_one

    a = fetch_one(
        con,
        """
        SELECT alamatlengkap, kotakabupaten, kodepos
        FROM alamatentity
        WHERE userid = %s AND isutama = true
        ORDER BY alamatid
        LIMIT 1
        """,
        (user_id,),
    )
    if not a:
        return None
    alamat = (a["alamatlengkap"] or "").strip()
    kota = (a["kotakabupaten"] or "").strip()
    kode = (a["kodepos"] or "").strip()
    if kota:
        return f"{alamat}, {kota} {kode}".strip()
    return alamat


def user_json(con, u: dict) -> dict:
    return {
        "user_id": int(u["id"]),
        "nama": u["nama"],
        "email": u["email"],
        "no_hp": u.get("no_hp") or None,
        "role": "admin" if u["role"] == "Administrator" else "pembeli",
        "alamat_utama": alamat_utama_teks(con, int(u["id"])),
    }


def alamat_json(r: dict) -> dict:
    return {
        "id": int(r["id"]),
        "user_id": int(r["user_id"]),
        "label": r.get("label"),
        "nama_penerima": r.get("nama_penerima") or "",
        "no_hp": r.get("no_hp") or "",
        "alamat_lengkap": r.get("alamat_lengkap") or "",
        "kota": r.get("kota") or "",
        "kode_pos": r.get("kode_pos") or "",
        "is_utama": bool(r.get("is_utama")),
    }
