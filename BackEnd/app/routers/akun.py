"""Endpoint profil, alamat, dan keranjang pembeli."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..db import execute, fetch_one, fetch_rows, fetch_value, get_db
from ..errors import ApiError, ok
from ..mappers import (
    FOTO_KATEGORI,
    FOTO_PLACEHOLDER,
    alamat_json,
    alamat_utama_teks,
    angka,
    user_json,
)
from ..security import current_pembeli, current_user
from ..wilayah import validasi as validasi_wilayah
from .transaksi import BarisIn, _siapkan_baris

router = APIRouter(tags=["akun"])

POLA_HP = re.compile(r"^(\+62|0)8\d{8,11}$")


class ProfilIn(BaseModel):
    nama: str = ""
    no_hp: str | None = None
    email: str | None = None


class AlamatIn(BaseModel):
    nama_penerima: str = ""
    no_hp: str = ""
    alamat_lengkap: str = ""
    kota: str = ""
    kode_pos: str = ""
    label: str | None = None
    jadikan_utama: bool | None = None
    is_utama: bool | None = None


class AlamatPatchIn(BaseModel):
    nama_penerima: str | None = None
    no_hp: str | None = None
    alamat_lengkap: str | None = None
    kota: str | None = None
    kode_pos: str | None = None
    label: str | None = None
    jadikan_utama: bool | None = None
    is_utama: bool | None = None


class UbahQtyIn(BaseModel):
    qty: int = Field(ge=1)


ALAMAT_SELECT = """
SELECT a.alamatid AS id, a.userid AS user_id, a.labelalamat AS label,
       a.namapenerima AS nama_penerima, a.nomorhppenerima AS no_hp,
       a.alamatlengkap AS alamat_lengkap, a.kotakabupaten AS kota,
       a.kodepos AS kode_pos, a.isutama AS is_utama
FROM alamatentity a
"""


def _baris_alamat(con, user_id: int, alamat_id: int | None = None) -> dict | None:
    if alamat_id is not None:
        return fetch_one(
            con,
            ALAMAT_SELECT + " WHERE a.alamatid = %s AND a.userid = %s",
            (alamat_id, user_id),
        )
    return None


@router.get("/profil")
def ambil_profil(user: dict = Depends(current_user), con=Depends(get_db)):
    return ok(user_json(con, user))


@router.patch("/profil")
def ubah_profil(
    payload: ProfilIn,
    user: dict = Depends(current_user),
    con=Depends(get_db),
):
    nama = (payload.nama or "").strip()
    no_hp = (payload.no_hp or "").strip() if payload.no_hp is not None else None
    if not nama:
        raise ApiError(422, "Nama wajib diisi.")
    if no_hp and not POLA_HP.match(no_hp):
        raise ApiError(422, "Nomor HP tidak valid")

    if no_hp:
        execute(
            con,
            "UPDATE userentity SET namalengkap = %s, nomorhp = %s WHERE userid = %s",
            (nama, no_hp, int(user["id"])),
        )
    else:
        execute(
            con,
            "UPDATE userentity SET namalengkap = %s WHERE userid = %s",
            (nama, int(user["id"])),
        )
    r = fetch_one(
        con,
        """
        SELECT userid AS id, namalengkap AS nama, email, nomorhp AS no_hp, role, username
        FROM userentity WHERE userid = %s
        """,
        (int(user["id"]),),
    )
    return ok(user_json(con, r))


@router.get("/alamat")
def daftar_alamat(user: dict = Depends(current_pembeli), con=Depends(get_db)):
    rows = fetch_rows(
        con,
        ALAMAT_SELECT + " WHERE a.userid = %s ORDER BY a.isutama DESC, a.alamatid",
        (int(user["id"]),),
    )
    return ok([alamat_json(r) for r in rows])


@router.post("/alamat")
def tambah_alamat(
    payload: AlamatIn,
    user: dict = Depends(current_pembeli),
    con=Depends(get_db),
):
    nama_penerima = (payload.nama_penerima or "").strip()
    no_hp = (payload.no_hp or "").strip()
    alamat_lengkap = (payload.alamat_lengkap or "").strip()
    kota = (payload.kota or "").strip()
    kode_pos = (payload.kode_pos or "").strip()
    if not nama_penerima or not no_hp or not alamat_lengkap or not kota or not kode_pos:
        raise ApiError(422, "Data alamat belum lengkap.")
    if not POLA_HP.match(no_hp):
        raise ApiError(422, "Nomor HP tidak valid")
    if validasi_wilayah(kota, kode_pos) is None:
        raise ApiError(422, "Kota dan kode pos tidak sesuai dengan data wilayah Indonesia.")

    user_id = int(user["id"])
    jumlah = int(fetch_value(con, "SELECT count(*) FROM alamatentity WHERE userid = %s", (user_id,)) or 0)
    utama = bool(payload.jadikan_utama or payload.is_utama) or jumlah == 0
    if utama:
        execute(
            con,
            "UPDATE alamatentity SET isutama = false WHERE userid = %s AND isutama = true",
            (user_id,),
        )
    label = (payload.label or "").strip() or None
    cur = execute(
        con,
        """
        INSERT INTO alamatentity
          (userid, labelalamat, alamatlengkap, kotakabupaten, kodepos, isutama,
           namapenerima, nomorhppenerima)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING alamatid
        """,
        (user_id, label, alamat_lengkap, kota, kode_pos, utama, nama_penerima, no_hp),
    )
    alamat_id = int(cur.fetchone()[0])
    return ok(alamat_json(_baris_alamat(con, user_id, alamat_id)))


@router.patch("/alamat/{alamat_id}")
def ubah_alamat(
    alamat_id: int,
    payload: AlamatPatchIn,
    user: dict = Depends(current_pembeli),
    con=Depends(get_db),
):
    user_id = int(user["id"])
    lama = _baris_alamat(con, user_id, alamat_id)
    if not lama:
        raise ApiError(404, "Alamat tidak ditemukan.")

    nama_penerima = (payload.nama_penerima if payload.nama_penerima is not None else lama["nama_penerima"] or "").strip()
    no_hp = (payload.no_hp if payload.no_hp is not None else lama["no_hp"] or "").strip()
    alamat_lengkap = (payload.alamat_lengkap if payload.alamat_lengkap is not None else lama["alamat_lengkap"] or "").strip()
    kota = (payload.kota if payload.kota is not None else lama["kota"] or "").strip()
    kode_pos = (payload.kode_pos if payload.kode_pos is not None else lama["kode_pos"] or "").strip()
    if not nama_penerima or not no_hp or not alamat_lengkap or not kota or not kode_pos:
        raise ApiError(422, "Data alamat belum lengkap.")
    if not POLA_HP.match(no_hp):
        raise ApiError(422, "Nomor HP tidak valid")
    if validasi_wilayah(kota, kode_pos) is None:
        raise ApiError(422, "Kota dan kode pos tidak sesuai dengan data wilayah Indonesia.")

    label = payload.label if payload.label is not None else lama["label"]
    label = (label or "").strip() or None
    utama = bool(lama["is_utama"]) or bool(payload.jadikan_utama or payload.is_utama)
    if utama and not lama["is_utama"]:
        execute(
            con,
            "UPDATE alamatentity SET isutama = false WHERE userid = %s AND isutama = true",
            (user_id,),
        )
    execute(
        con,
        """
        UPDATE alamatentity
        SET namapenerima = %s, nomorhppenerima = %s, alamatlengkap = %s,
            kotakabupaten = %s, kodepos = %s, labelalamat = %s, isutama = %s
        WHERE alamatid = %s AND userid = %s
        """,
        (nama_penerima, no_hp, alamat_lengkap, kota, kode_pos, label, utama, alamat_id, user_id),
    )
    return ok(alamat_json(_baris_alamat(con, user_id, alamat_id)))


@router.delete("/alamat/{alamat_id}")
def hapus_alamat(
    alamat_id: int,
    user: dict = Depends(current_pembeli),
    con=Depends(get_db),
):
    user_id = int(user["id"])
    lama = _baris_alamat(con, user_id, alamat_id)
    if not lama:
        raise ApiError(404, "Alamat tidak ditemukan.")
    if fetch_value(
        con,
        "SELECT 1 FROM pesananentity WHERE alamatpengirimanid = %s LIMIT 1",
        (alamat_id,),
    ):
        raise ApiError(409, "Alamat tidak dapat dihapus karena sudah dipakai pesanan.")

    if lama["is_utama"]:
        jumlah = int(
            fetch_value(con, "SELECT count(*) FROM alamatentity WHERE userid = %s", (user_id,)) or 0
        )
        if jumlah <= 1:
            raise ApiError(409, "Alamat utama tidak dapat dihapus tanpa alamat pengganti.")
    execute(con, "DELETE FROM alamatentity WHERE alamatid = %s AND userid = %s", (alamat_id, user_id))
    if lama["is_utama"]:
        pengganti = fetch_one(
            con,
            "SELECT alamatid FROM alamatentity WHERE userid = %s ORDER BY alamatid LIMIT 1",
            (user_id,),
        )
        if pengganti:
            execute(
                con,
                "UPDATE alamatentity SET isutama = true WHERE alamatid = %s",
                (int(pengganti["alamatid"]),),
            )
    return ok(None, message="Alamat dihapus.")


def _keranjang_id(con, user_id: int, buat: bool = False) -> int | None:
    keranjang = fetch_one(
        con,
        "SELECT keranjangid FROM keranjangentity WHERE useridorsessionid = %s",
        (user_id,),
    )
    if not keranjang and buat:
        execute(
            con,
            """
            INSERT INTO keranjangentity (useridorsessionid) VALUES (%s)
            ON CONFLICT (useridorsessionid) DO NOTHING
            """,
            (user_id,),
        )
        keranjang = fetch_one(
            con,
            "SELECT keranjangid FROM keranjangentity WHERE useridorsessionid = %s",
            (user_id,),
        )
    return int(keranjang["keranjangid"]) if keranjang else None


def _muat_keranjang(con, user_id: int) -> dict:
    keranjang_id = _keranjang_id(con, user_id)
    kosong = {"item": [], "subtotal": 0, "total_item": 0}
    if not keranjang_id:
        return kosong
    baris = fetch_rows(
        con,
        """
        SELECT i.itemkeranjangid AS id, i.produkid AS produk_id, p.namaproduk AS nama,
               p.kategori, p.ukuran, i.varianid AS varian_id, i.jumlah,
               p.fotoproduk AS foto, v.berat, v.rasa, v.harga AS harga_varian,
               p.hargasatuan AS harga_produk, v.stok AS stok_varian,
               p.stoktersedia AS stok_produk
        FROM itemkeranjangentity i
        JOIN produkentity p ON p.produkid = i.produkid
        LEFT JOIN produkvarianentity v ON v.varianid = i.varianid
        WHERE i.keranjangid = %s
        ORDER BY i.itemkeranjangid
        """,
        (keranjang_id,),
    )
    if not baris:
        return kosong

    opsi_rows = fetch_rows(
        con,
        """
        SELECT o.opsikeranjangid AS id, o.itemkeranjangid, o.produkid AS produk_id,
               o.jumlah, op.namaproduk AS nama, op.hargasatuan AS harga,
               op.fotoproduk AS foto, op.kategori
        FROM opsikeranjangentity o
        JOIN itemkeranjangentity i ON i.itemkeranjangid = o.itemkeranjangid
        JOIN produkentity op ON op.produkid = o.produkid
        WHERE i.keranjangid = %s
        ORDER BY o.opsikeranjangid
        """,
        (keranjang_id,),
    )
    opsi_per: dict[int, list[dict]] = {}
    for o in opsi_rows:
        opsi_per.setdefault(int(o["itemkeranjangid"]), []).append(
            {
                "id": int(o["id"]),
                "produk_id": int(o["produk_id"]),
                "nama": o["nama"],
                "harga": angka(o["harga"]),
                "qty": int(o["jumlah"]),
                "foto": o["foto"] or FOTO_KATEGORI.get(o["kategori"], FOTO_PLACEHOLDER),
            }
        )

    item = []
    subtotal = 0
    for r in baris:
        harga = angka(r["harga_varian"] if r["harga_varian"] is not None else r["harga_produk"])
        qty = int(r["jumlah"])
        opsi = opsi_per.get(int(r["id"]), [])
        subtotal += harga * qty + sum(o["harga"] * o["qty"] for o in opsi)
        varian = None
        if r["berat"] or r["rasa"]:
            varian = " · ".join(x for x in (r["berat"], r["rasa"]) if x)
        item.append(
            {
                "id": int(r["id"]),
                "produk_id": int(r["produk_id"]),
                "varian_id": int(r["varian_id"]) if r["varian_id"] is not None else None,
                "nama": r["nama"],
                "ukuran": r["ukuran"] or "",
                "varian": varian,
                "harga": harga,
                "qty": qty,
                "stok": int(r["stok_varian"] if r["stok_varian"] is not None else r["stok_produk"]),
                "foto": r["foto"] or FOTO_KATEGORI.get(r["kategori"], FOTO_PLACEHOLDER),
                "opsi": opsi,
            }
        )
    return {"item": item, "subtotal": angka(subtotal), "total_item": sum(i["qty"] for i in item)}


@router.get("/keranjang")
def ambil_keranjang(user: dict = Depends(current_pembeli), con=Depends(get_db)):
    return ok(_muat_keranjang(con, int(user["id"])))


@router.post("/keranjang/item")
def tambah_item_keranjang(
    payload: BarisIn, user: dict = Depends(current_pembeli), con=Depends(get_db)
):
    user_id = int(user["id"])
    if len({o.produk_id for o in payload.opsi}) != len(payload.opsi):
        raise ApiError(422, "Komponen tambahan tidak valid.")
    info = _siapkan_baris(con, payload, periksa_stok=True)
    if any(int(o["produk_id"]) == int(info["produk_id"]) for o in info["opsi"]):
        raise ApiError(422, "Komponen tambahan tidak valid.")
    keranjang_id = _keranjang_id(con, user_id, buat=True)

    lama = fetch_one(
        con,
        """
        SELECT itemkeranjangid AS id, jumlah
        FROM itemkeranjangentity
        WHERE keranjangid = %s AND produkid = %s
          AND COALESCE(varianberat, '') = COALESCE(%s, '')
          AND COALESCE(varianrasa, '') = COALESCE(%s, '')
        """,
        (
            keranjang_id,
            info["produk_id"],
            info["varian_berat"],
            info["varian_rasa"],
        ),
    )
    if lama:
        item_id = int(lama["id"])
        jumlah_baru = min(int(lama["jumlah"]) + int(info["qty"]), int(info["stok"]))
        execute(
            con,
            """
            UPDATE itemkeranjangentity
            SET jumlah = %s, varianid = COALESCE(%s, varianid)
            WHERE itemkeranjangid = %s
            """,
            (jumlah_baru, info["varian_id"], item_id),
        )
    else:
        cur = execute(
            con,
            """
            INSERT INTO itemkeranjangentity
              (keranjangid, produkid, jumlah, varianberat, varianrasa, varianid)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING itemkeranjangid
            """,
            (
                keranjang_id,
                info["produk_id"],
                info["qty"],
                info["varian_berat"],
                info["varian_rasa"],
                info["varian_id"],
            ),
        )
        item_id = int(cur.fetchone()[0])

    if payload.opsi:
        execute(
            con,
            "DELETE FROM opsikeranjangentity WHERE itemkeranjangid = %s",
            (item_id,),
        )
        for o in info["opsi"]:
            execute(
                con,
                """
                INSERT INTO opsikeranjangentity (itemkeranjangid, produkid, jumlah)
                VALUES (%s, %s, %s)
                """,
                (item_id, o["produk_id"], o["qty"]),
            )
    return ok(_muat_keranjang(con, user_id))


@router.patch("/keranjang/item/{item_id}")
def ubah_qty_keranjang(
    item_id: int, payload: UbahQtyIn, user: dict = Depends(current_pembeli), con=Depends(get_db)
):
    row = fetch_one(
        con,
        """
        SELECT i.itemkeranjangid, i.varianid, p.namaproduk, p.stoktersedia,
               v.stok AS stok_varian
        FROM itemkeranjangentity i
        JOIN keranjangentity k ON k.keranjangid = i.keranjangid
        JOIN produkentity p ON p.produkid = i.produkid
        LEFT JOIN produkvarianentity v ON v.varianid = i.varianid
        WHERE i.itemkeranjangid = %s AND k.useridorsessionid = %s
        """,
        (item_id, int(user["id"])),
    )
    if not row:
        raise ApiError(404, "Item keranjang tidak ditemukan.")
    stok = int(row["stok_varian"] if row["stok_varian"] is not None else row["stoktersedia"])
    if int(payload.qty) > stok:
        raise ApiError(409, f"Stok {row['namaproduk']} tidak mencukupi (tersisa {stok}).")
    execute(
        con,
        "UPDATE itemkeranjangentity SET jumlah = %s WHERE itemkeranjangid = %s",
        (int(payload.qty), item_id),
    )
    return ok(_muat_keranjang(con, int(user["id"])))


@router.delete("/keranjang/item/{item_id}")
def hapus_item_keranjang(
    item_id: int, user: dict = Depends(current_pembeli), con=Depends(get_db)
):
    cur = execute(
        con,
        """
        DELETE FROM itemkeranjangentity i
        USING keranjangentity k
        WHERE i.keranjangid = k.keranjangid
          AND i.itemkeranjangid = %s AND k.useridorsessionid = %s
        """,
        (item_id, int(user["id"])),
    )
    if cur.rowcount == 0:
        raise ApiError(404, "Item keranjang tidak ditemukan.")
    return ok(_muat_keranjang(con, int(user["id"])))


@router.delete("/keranjang")
def kosongkan_keranjang(user: dict = Depends(current_pembeli), con=Depends(get_db)):
    keranjang_id = _keranjang_id(con, int(user["id"]))
    if keranjang_id:
        execute(
            con,
            "DELETE FROM itemkeranjangentity WHERE keranjangid = %s",
            (keranjang_id,),
        )
    return ok(_muat_keranjang(con, int(user["id"])))
