"""Endpoint publik: beranda, katalog produk, paket."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..cache import cache_get, cache_set
from ..db import fetch_rows, fetch_value, get_db
from ..errors import ApiError, ok
from ..mappers import (
    KATEGORI,
    PRODUK_SELECT,
    daftar_paket,
    muat_varian,
    produk_json,
)
from .. import wilayah

router = APIRouter(tags=["publik"])

HERO = {
    "eyebrow": "Tembakau & perlengkapan racik",
    "judul": "Racik yang pas,",
    "judul_aksen": "kirim ke mana saja.",
    "subjudul": "Stok real-time, bayar QRIS, pantau pengiriman sampai tiba.",
}


@router.get("/wilayah")
def cari_wilayah(q: str = "", limit: int = 10):
    """Autocomplete kota/kecamatan/kode pos dari data wilayah lokal."""
    return ok(wilayah.cari(q, limit))


@router.get("/beranda")
def beranda(con=Depends(get_db)):
    tersimpan = cache_get("beranda")
    if tersimpan is not None:
        return tersimpan

    jumlah_kategori = {
        r["kategori"]: int(r["jumlah"])
        for r in fetch_rows(
            con,
            "SELECT kategori, count(*) AS jumlah FROM produkentity WHERE isaktif = true GROUP BY kategori",
        )
    }
    kategori = [{"nama": k, "jumlah": jumlah_kategori.get(k, 0)} for k in KATEGORI]

    semua_varian = muat_varian(con)
    pilihan = [
        produk_json(r, semua_varian)
        for r in fetch_rows(
            con,
            PRODUK_SELECT
            + " WHERE p.isaktif = true AND p.kategori <> 'Paket' ORDER BY p.produkid LIMIT 5",
        )
    ]
    koleksi = [
        produk_json(r, semua_varian)
        for r in fetch_rows(
            con,
            PRODUK_SELECT
            + " WHERE p.isaktif = true AND p.kategori IN ('Papir', 'Filter') ORDER BY p.produkid LIMIT 5",
        )
    ]
    paket = daftar_paket(con, "WHERE pk.isaktif = true AND pk.tampildiberanda = true")

    hasil = ok(
        {
            "hero": HERO,
            "kategori": kategori,
            "pilihan": pilihan,
            "paket": paket,
            "koleksi": koleksi,
        }
    )
    cache_set("beranda", hasil)
    return hasil


@router.get("/opsi")
def daftar_opsi(con=Depends(get_db)):
    """Komponen tambahan opsional (produk kategori Papir/Filter yang aktif)."""
    rows = fetch_rows(
        con,
        """
        SELECT produkid AS produk_id, namaproduk AS nama, hargasatuan AS harga,
               stoktersedia AS stok, fotoproduk AS foto, kategori
        FROM produkentity
        WHERE isaktif = true AND kategori IN ('Papir', 'Filter')
        ORDER BY produkid
        """,
    )
    return ok(
        [
            {
                "produk_id": int(r["produk_id"]),
                "nama": r["nama"],
                "harga": int(r["harga"]),
                "stok": int(r["stok"]),
                "foto": r["foto"],
                "kategori": r["kategori"],
            }
            for r in rows
        ]
    )


@router.get("/produk")
def daftar_produk(
    q: str = "",
    kategori: str | None = None,
    harga_min: int = 0,
    harga_max: int = 0,
    sort: str = "new",
    page: int = 1,
    per: int = 6,
    con=Depends(get_db),
):
    page = max(1, page)
    per = max(1, per)
    kunci_cache = f"produk:{q}|{kategori}|{harga_min}|{harga_max}|{sort}|{page}|{per}"
    tersimpan = cache_get(kunci_cache)
    if tersimpan is not None:
        return tersimpan

    syarat = ["p.isaktif = true"]
    params: list = []
    kata = q.strip()
    if kata:
        syarat.append("(p.namaproduk ILIKE %s OR coalesce(p.deskripsi, '') ILIKE %s)")
        params += [f"%{kata}%", f"%{kata}%"]
    if kategori:
        syarat.append("p.kategori = %s")
        params.append(kategori)
    if harga_min > 0:
        syarat.append("p.hargasatuan >= %s")
        params.append(harga_min)
    if harga_max > 0:
        syarat.append("p.hargasatuan <= %s")
        params.append(harga_max)
    where_sql = " WHERE " + " AND ".join(syarat)

    total = int(
        fetch_value(
            con,
            "SELECT count(*) FROM produkentity p" + where_sql,
            tuple(params),
        )
        or 0
    )
    urut = {
        "low": "p.hargasatuan ASC, p.produkid ASC",
        "high": "p.hargasatuan DESC, p.produkid DESC",
        "new": "p.produkid DESC",
    }.get(sort, "p.produkid DESC")
    baris = fetch_rows(
        con,
        PRODUK_SELECT + where_sql + f" ORDER BY {urut} LIMIT %s OFFSET %s",
        tuple(params + [per, (page - 1) * per]),
    )
    semua_varian = muat_varian(con)
    data = [produk_json(r, semua_varian) for r in baris]
    hasil = ok(data, meta={"page": page, "per": per, "total": total})
    cache_set(kunci_cache, hasil)
    return hasil


@router.get("/produk/{produk_id}")
def detail_produk(produk_id: int, con=Depends(get_db)):
    tersimpan = cache_get(f"produk:{produk_id}")
    if tersimpan is not None:
        return tersimpan

    r = fetch_rows(
        con,
        PRODUK_SELECT + " WHERE p.produkid = %s AND p.isaktif = true",
        (produk_id,),
    )
    if not r:
        raise ApiError(404, "Produk tidak ditemukan.")
    semua_varian = muat_varian(con)
    hasil = ok(produk_json(r[0], semua_varian))
    cache_set(f"produk:{produk_id}", hasil)
    return hasil


@router.get("/paket")
def daftar_paket_publik(con=Depends(get_db)):
    tersimpan = cache_get("paket")
    if tersimpan is not None:
        return tersimpan
    hasil = ok(daftar_paket(con, "WHERE pk.isaktif = true"))
    cache_set("paket", hasil)
    return hasil


@router.get("/paket/{paket_id}")
def detail_paket(paket_id: int, con=Depends(get_db)):
    tersimpan = cache_get(f"paket:{paket_id}")
    if tersimpan is not None:
        return tersimpan
    hasil = daftar_paket(con, "WHERE pk.paketid = %s AND pk.isaktif = true", (paket_id,))
    if not hasil:
        raise ApiError(404, "Paket tidak ditemukan.")
    hasil = ok(hasil[0])
    cache_set(f"paket:{paket_id}", hasil)
    return hasil
