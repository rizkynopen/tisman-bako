"""Endpoint khusus Administrator: dashboard, produk, paket, mutasi, laporan."""

from __future__ import annotations

import io
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, File, Response, UploadFile
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
from pydantic import BaseModel, Field

from ..db import execute, fetch_one, fetch_rows, fetch_value, get_db
from ..errors import ApiError, ok
from ..mappers import (
    FOTO_KATEGORI,
    FOTO_PLACEHOLDER,
    KATEGORI,
    PRODUK_SELECT,
    angka,
    daftar_paket,
    muat_varian,
    produk_json,
    status_stok,
)
from ..security import current_admin
from ..storage import FotoTidakValid, GagalUnggah, simpan_foto
from ..stok import sinkron_stok_paket
from .transaksi import PESANAN_SELECT, _peta_pesanan, jalankan_tugas_otomatis

router = APIRouter(prefix="/admin", tags=["admin"])
JAKARTA = ZoneInfo("Asia/Jakarta")


# --------------------------------------------------------------- model input

class ProdukIn(BaseModel):
    nama: str = ""
    kategori: str = "Tembakau"
    ukuran: str = ""
    harga: float = 0
    stok: int = 0
    status: str | None = None
    deskripsi: str = ""
    foto: str | None = None
    berat_gram: int | None = None


class ProdukPatchIn(BaseModel):
    nama: str | None = None
    kategori: str | None = None
    ukuran: str | None = None
    harga: float | None = None
    stok: int | None = None
    status: str | None = None
    deskripsi: str | None = None
    foto: str | None = None
    berat_gram: int | None = None


class BarangMasukIn(BaseModel):
    produk_id: int | None = None
    qty: int = 0
    tanggal: str = ""
    pemasok: str = ""


class BarangKeluarIn(BaseModel):
    produk_id: int | None = None
    qty: int = 0
    tanggal: str = ""
    alasan: str = ""


class ItemPaketIn(BaseModel):
    produk_id: int
    qty: int = 1


class PaketIn(BaseModel):
    nama: str = ""
    deskripsi: str = ""
    harga_paket: float = 0
    status: str | None = None
    tampil_beranda: bool = False
    foto: str | None = None
    berat_gram: int | None = None
    item: list[ItemPaketIn] = Field(default_factory=list)


class PaketPatchIn(BaseModel):
    nama: str | None = None
    deskripsi: str | None = None
    harga_paket: float | None = None
    status: str | None = None
    tampil_beranda: bool | None = None
    foto: str | None = None
    berat_gram: int | None = None
    item: list[ItemPaketIn] | None = None


class ResiIn(BaseModel):
    nomor_resi: str = ""


# -------------------------------------------------------------------- helper

def _tanggal_ke_dt(teks: str) -> datetime:
    try:
        d = date.fromisoformat((teks or "").strip())
    except ValueError as exc:
        raise ValueError("tanggal tidak valid") from exc
    return datetime.combine(d, time(12, 0), tzinfo=JAKARTA)


def _ambil_produk_admin(con, produk_id: int) -> dict | None:
    return fetch_one(
        con,
        """
        SELECT produkid AS id, namaproduk AS nama, kategori, deskripsi,
               hargasatuan AS harga, stoktersedia AS stok, fotoproduk AS foto,
               isaktif AS aktif, ukuran, beratgram AS berat_gram
        FROM produkentity
        WHERE produkid = %s AND kategori <> 'Paket'
        """,
        (produk_id,),
    )


def _foto_valid(nilai: str | None, cadangan: str) -> str:
    if nilai is None:
        return cadangan
    foto = nilai.strip()
    if not foto:
        return cadangan
    if len(foto) > 500 or not foto.startswith(
        ("/api/uploads/", "/img/", "https://", "http://")
    ):
        raise ApiError(422, "Foto produk tidak valid.")
    return foto


def _berat_valid(nilai: int | None, cadangan: int) -> int:
    if nilai is None:
        return max(1, int(cadangan or 1))
    if int(nilai) <= 0 or int(nilai) > 100_000:
        raise ApiError(422, "Berat produk harus lebih dari 0 gram.")
    return int(nilai)


@router.post("/upload/foto")
def unggah_foto(file: UploadFile = File(...), user: dict = Depends(current_admin)):
    data = file.file.read(2 * 1024 * 1024 + 1)
    try:
        url = simpan_foto(data, file.content_type or "")
    except FotoTidakValid as exc:
        raise ApiError(422, str(exc)) from exc
    except GagalUnggah as exc:
        raise ApiError(502, str(exc)) from exc
    return ok({"url": url})


def _produk_admin_json(con, produk_id: int) -> dict:
    r = fetch_one(
        con,
        PRODUK_SELECT + " WHERE p.produkid = %s",
        (produk_id,),
    )
    return produk_json(r, muat_varian(con))


# ----------------------------------------------------------------- dashboard

@router.get("/dashboard")
def dashboard(user: dict = Depends(current_admin), con=Depends(get_db)):
    jalankan_tugas_otomatis(con)
    barang = fetch_rows(
        con,
        """
        SELECT produkid AS id, namaproduk AS nama, kategori, stoktersedia AS stok
        FROM produkentity
        WHERE isaktif = true AND kategori <> 'Paket'
        ORDER BY produkid
        """,
    )
    total_stok = sum(int(b["stok"]) for b in barang)
    kpi = {
        "total_produk": len(barang),
        "total_stok": total_stok,
        "stok_menipis": sum(1 for b in barang if 0 < int(b["stok"]) <= 5),
        "produk_habis": sum(1 for b in barang if int(b["stok"]) <= 0),
        "total_pesanan": int(fetch_value(con, "SELECT count(*) FROM pesananentity") or 0),
    }

    # Penjualan 7 hari terakhir (unit terjual, dinormalisasi 0-100 untuk tinggi grafik).
    hari_ini = datetime.now(JAKARTA).date()
    mulai = hari_ini - timedelta(days=6)
    penjualan_rows = fetch_rows(
        con,
        """
        SELECT to_char(tanggalmutasi AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS tgl,
               COALESCE(SUM(jumlah), 0) AS unit
        FROM mutasistokentity
        WHERE jenismutasi = 'Penjualan'
          AND (tanggalmutasi AT TIME ZONE 'Asia/Jakarta')::date BETWEEN %s AND %s
        GROUP BY 1
        """,
        (mulai, hari_ini),
    )
    peta_unit = {r["tgl"]: int(r["unit"]) for r in penjualan_rows}
    nama_hari = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
    hari = [hari_ini - timedelta(days=i) for i in range(6, -1, -1)]
    unit = [peta_unit.get(d.isoformat(), 0) for d in hari]
    maks_unit = max(unit) if unit else 0
    penjualan = [
        {
            "hari": nama_hari[d.weekday()],
            "nilai": int(round(u / maks_unit * 100)) if maks_unit else 0,
        }
        for d, u in zip(hari, unit)
    ]

    kategori_urut = ["Tembakau", "Papir", "Filter", "Aksesori"]
    stok_kategori = [
        {
            "nama": k,
            "jumlah": sum(int(b["stok"]) for b in barang if b["kategori"] == k),
        }
        for k in kategori_urut
    ]
    kritis = sorted(
        (b for b in barang if int(b["stok"]) <= 5),
        key=lambda b: (0 if int(b["stok"]) > 0 else 1, int(b["id"])),
    )[:5]
    stok_kritis = [
        {
            "id": int(b["id"]),
            "nama": b["nama"],
            "status": status_stok(int(b["stok"])),
            "stok": int(b["stok"]),
        }
        for b in kritis
    ]

    pesanan_terbaru = [
        {
            "kode": r["kode"],
            "total": angka(r["total"]),
            "status": r["status"],
        }
        for r in fetch_rows(
            con,
            """
            SELECT transaksiid AS kode, totalbayar AS total, statuspesanan AS status
            FROM pesananentity
            ORDER BY tanggaltransaksi DESC, transaksiid DESC
            LIMIT 3
            """,
        )
    ]

    aktivitas = [
        {
            "tanggal": r["tanggal"],
            "produk": r["produk"],
            "jenis": r["jenis"],
            "keterangan": r["keterangan"] or "",
        }
        for r in fetch_rows(
            con,
            """
            SELECT to_char(m.tanggalmutasi AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS tanggal,
                   p.namaproduk AS produk, m.jenismutasi AS jenis, m.keterangan
            FROM mutasistokentity m
            JOIN produkentity p ON p.produkid = m.produkid
            ORDER BY m.tanggalmutasi DESC, m.mutasiid DESC
            LIMIT 5
            """,
        )
    ]

    return ok(
        {
            "kpi": kpi,
            "penjualan": penjualan,
            "stok_kategori": stok_kategori,
            "stok_kritis": stok_kritis,
            "pesanan_terbaru": pesanan_terbaru,
            "aktivitas": aktivitas,
        }
    )


# ------------------------------------------------------------------- produk

@router.get("/produk")
def daftar_produk_admin(user: dict = Depends(current_admin), con=Depends(get_db)):
    rows = fetch_rows(
        con,
        PRODUK_SELECT
        + " WHERE p.kategori <> 'Paket' ORDER BY p.produkid",
    )
    semua_varian = muat_varian(con)
    return ok([produk_json(r, semua_varian) for r in rows])


@router.post("/produk")
def tambah_produk(payload: ProdukIn, user: dict = Depends(current_admin), con=Depends(get_db)):
    nama = (payload.nama or "").strip()
    harga = float(payload.harga or 0)
    if not nama or harga <= 0:
        raise ApiError(422, "Nama produk dan harga wajib diisi.")
    kategori = payload.kategori or "Tembakau"
    if kategori not in KATEGORI:
        raise ApiError(422, "Kategori produk tidak valid.")
    if kategori == "Paket":
        raise ApiError(422, "Kategori Paket dikelola lewat menu Paket / Bundling.")
    stok = int(payload.stok or 0)
    if stok < 0:
        raise ApiError(422, "Stok awal tidak boleh negatif.")
    aktif = (payload.status or "aktif") != "nonaktif"
    foto = _foto_valid(payload.foto, FOTO_KATEGORI.get(kategori, FOTO_PLACEHOLDER))
    berat_gram = _berat_valid(payload.berat_gram, 500)
    cur = execute(
        con,
        """
        INSERT INTO produkentity
          (namaproduk, kategori, deskripsi, hargasatuan, stoktersedia, fotoproduk,
           isaktif, ukuran, beratgram)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING produkid
        """,
        (
            nama,
            kategori,
            (payload.deskripsi or "").strip(),
            harga,
            stok,
            foto,
            aktif,
            (payload.ukuran or "").strip(),
            berat_gram,
        ),
    )
    produk_id = int(cur.fetchone()[0])
    from ..cache import cache_clear

    cache_clear()
    return ok(_produk_admin_json(con, produk_id))


@router.patch("/produk/{produk_id}")
def ubah_produk(
    produk_id: int,
    payload: ProdukPatchIn,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    lama = _ambil_produk_admin(con, produk_id)
    if not lama:
        raise ApiError(404, "Produk tidak ditemukan.")
    nama = (payload.nama if payload.nama is not None else lama["nama"] or "").strip()
    kategori = payload.kategori if payload.kategori is not None else lama["kategori"]
    if kategori not in KATEGORI:
        raise ApiError(422, "Kategori produk tidak valid.")
    if kategori == "Paket":
        raise ApiError(422, "Kategori Paket dikelola lewat menu Paket / Bundling.")
    harga = float(payload.harga) if payload.harga is not None else float(angka(lama["harga"]))
    if not nama or harga <= 0:
        raise ApiError(422, "Nama produk dan harga wajib diisi.")
    stok = int(payload.stok) if payload.stok is not None else int(lama["stok"])
    if stok < 0:
        raise ApiError(422, "Stok tidak boleh negatif.")
    aktif = lama["aktif"] if payload.status is None else payload.status != "nonaktif"
    deskripsi = (
        (payload.deskripsi if payload.deskripsi is not None else lama["deskripsi"] or "").strip()
    )
    ukuran = (payload.ukuran if payload.ukuran is not None else lama["ukuran"] or "").strip()
    foto = (
        _foto_valid(payload.foto, FOTO_KATEGORI.get(kategori, FOTO_PLACEHOLDER))
        if payload.foto is not None
        else (lama["foto"] or FOTO_KATEGORI.get(kategori, FOTO_PLACEHOLDER))
    )
    berat_gram = _berat_valid(payload.berat_gram, int(lama["berat_gram"] or 500))
    execute(
        con,
        """
        UPDATE produkentity
        SET namaproduk = %s, kategori = %s, deskripsi = %s, hargasatuan = %s,
            stoktersedia = %s, isaktif = %s, ukuran = %s, fotoproduk = %s,
            beratgram = %s
        WHERE produkid = %s
        """,
        (nama, kategori, deskripsi, harga, stok, aktif, ukuran, foto, berat_gram, produk_id),
    )
    sinkron_stok_paket(con)
    return ok(_produk_admin_json(con, produk_id))


@router.delete("/produk/{produk_id}")
def hapus_produk(produk_id: int, user: dict = Depends(current_admin), con=Depends(get_db)):
    lama = _ambil_produk_admin(con, produk_id)
    if not lama:
        raise ApiError(404, "Produk tidak ditemukan.")
    dipakai = fetch_value(
        con,
        """
        SELECT EXISTS (SELECT 1 FROM itempesananentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM mutasistokentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM paketitementity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM opsipesananentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM opsikeranjangentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM itemkeranjangentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM barangnonpenjualanentity WHERE produkid = %s)
        """,
        tuple([produk_id] * 7),
    )
    if dipakai:
        execute(con, "UPDATE produkentity SET isaktif = false WHERE produkid = %s", (produk_id,))
        sinkron_stok_paket(con)
        return ok(None, message="Produk dinonaktifkan karena memiliki riwayat transaksi.")
    execute(con, "DELETE FROM produkentity WHERE produkid = %s", (produk_id,))
    sinkron_stok_paket(con)
    return ok(None, message="Produk dihapus.")


# --------------------------------------------------------------- barang masuk

@router.post("/barang-masuk")
def barang_masuk(
    payload: BarangMasukIn,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    pesan = "Jumlah kuantitas barang masuk harus lebih dari 0 dan data wajib diisi"
    qty = int(payload.qty or 0)
    pemasok = (payload.pemasok or "").strip()
    produk = (
        fetch_one(
            con,
            "SELECT produkid AS id, namaproduk AS nama FROM produkentity WHERE produkid = %s",
            (int(payload.produk_id),),
        )
        if payload.produk_id
        else None
    )
    if not produk or qty <= 0 or not pemasok or not payload.tanggal:
        raise ApiError(422, pesan)
    try:
        tanggal = _tanggal_ke_dt(payload.tanggal)
    except ValueError as exc:
        raise ApiError(422, pesan) from exc

    execute(
        con,
        "UPDATE produkentity SET stoktersedia = stoktersedia + %s WHERE produkid = %s",
        (qty, int(produk["id"])),
    )
    execute(
        con,
        """
        INSERT INTO mutasistokentity
          (produkid, jenismutasi, jumlah, tanggalmutasi, keterangan, namapemasok, dicatatoleh)
        VALUES (%s, 'Masuk', %s, %s, %s, %s, %s)
        """,
        (
            int(produk["id"]),
            qty,
            tanggal,
            f"Restock dari {pemasok}",
            pemasok,
            int(user["id"]),
        ),
    )
    sinkron_stok_paket(con)
    return ok(_produk_admin_json(con, int(produk["id"])))


@router.get("/barang-masuk")
def daftar_barang_masuk(user: dict = Depends(current_admin), con=Depends(get_db)):
    rows = fetch_rows(
        con,
        """
        SELECT m.mutasiid AS id,
               to_char(m.tanggalmutasi AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS tanggal,
               p.namaproduk AS produk, m.jumlah, m.namapemasok AS pemasok
        FROM mutasistokentity m
        JOIN produkentity p ON p.produkid = m.produkid
        WHERE m.jenismutasi = 'Masuk'
        ORDER BY m.tanggalmutasi DESC, m.mutasiid DESC
        """,
    )
    return ok(
        [
            {
                "id": int(r["id"]),
                "tanggal": r["tanggal"],
                "produk": r["produk"],
                "jumlah": int(r["jumlah"]),
                "pemasok": r["pemasok"] or "",
            }
            for r in rows
        ]
    )


# --------------------------------------------------------------- barang keluar

@router.post("/barang-keluar")
def barang_keluar(
    payload: BarangKeluarIn,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    pesan = "Jumlah pengeluaran melebihi stok yang tersedia atau alasan belum diisi"
    qty = int(payload.qty or 0)
    alasan = (payload.alasan or "").strip()
    produk = (
        fetch_one(
            con,
            "SELECT produkid AS id, namaproduk AS nama, stoktersedia AS stok FROM produkentity WHERE produkid = %s",
            (int(payload.produk_id),),
        )
        if payload.produk_id
        else None
    )
    try:
        tanggal = _tanggal_ke_dt(payload.tanggal) if payload.tanggal else None
    except ValueError as exc:
        raise ApiError(422, pesan) from exc
    if (
        not produk
        or qty <= 0
        or not alasan
        or tanggal is None
        or qty > int(produk["stok"])
    ):
        raise ApiError(422, pesan)

    execute(
        con,
        "UPDATE produkentity SET stoktersedia = stoktersedia - %s WHERE produkid = %s",
        (qty, int(produk["id"])),
    )
    execute(
        con,
        """
        INSERT INTO mutasistokentity
          (produkid, jenismutasi, jumlah, tanggalmutasi, keterangan, namapemasok, dicatatoleh)
        VALUES (%s, 'Keluar non-penjualan', %s, %s, %s, NULL, %s)
        """,
        (int(produk["id"]), qty, tanggal, alasan, int(user["id"])),
    )
    execute(
        con,
        """
        INSERT INTO barangnonpenjualanentity
          (namabarang, jenisbarang, jumlahunit, kondisibarang, tanggalcatat, produkid, dicatatoleh)
        VALUES (%s, 'Keluar non-penjualan', %s, %s, %s, %s, %s)
        """,
        (produk["nama"], qty, alasan[:50], tanggal, int(produk["id"]), int(user["id"])),
    )
    sinkron_stok_paket(con)
    return ok(_produk_admin_json(con, int(produk["id"])))


@router.get("/barang-keluar")
def daftar_barang_keluar(user: dict = Depends(current_admin), con=Depends(get_db)):
    rows = fetch_rows(
        con,
        """
        SELECT m.mutasiid AS id,
               to_char(m.tanggalmutasi AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS tanggal,
               p.namaproduk AS produk, m.jumlah, m.keterangan AS alasan,
               COALESCE(u.namalengkap, 'Administrator') AS administrator
        FROM mutasistokentity m
        JOIN produkentity p ON p.produkid = m.produkid
        LEFT JOIN userentity u ON u.userid = m.dicatatoleh
        WHERE m.jenismutasi = 'Keluar non-penjualan'
        ORDER BY m.tanggalmutasi DESC, m.mutasiid DESC
        """,
    )
    return ok(
        [
            {
                "id": int(r["id"]),
                "tanggal": r["tanggal"],
                "produk": r["produk"],
                "jumlah": int(r["jumlah"]),
                "alasan": r["alasan"] or "",
                "administrator": r["administrator"],
            }
            for r in rows
        ]
    )


# --------------------------------------------------------------------- paket

def _validasi_item_paket(con, items: list[ItemPaketIn]) -> list[dict]:
    hasil: list[dict] = []
    terlihat: set[int] = set()
    for it in items:
        qty = int(it.qty)
        if qty <= 0:
            raise ApiError(422, "Jumlah isi paket harus lebih dari 0.")
        p = fetch_one(
            con,
            """
            SELECT produkid AS id, namaproduk AS nama, hargasatuan AS harga,
                   stoktersedia AS stok, kategori
            FROM produkentity WHERE produkid = %s
            """,
            (int(it.produk_id),),
        )
        if not p:
            raise ApiError(422, "Produk isi paket tidak ditemukan.")
        if p["kategori"] == "Paket":
            raise ApiError(422, "Paket tidak boleh berisi paket lain.")
        if int(p["id"]) in terlihat:
            raise ApiError(422, "Produk isi paket tidak boleh duplikat.")
        terlihat.add(int(p["id"]))
        hasil.append(
            {
                "produk_id": int(p["id"]),
                "nama": p["nama"],
                "harga": angka(p["harga"]),
                "stok": int(p["stok"]),
                "qty": qty,
            }
        )
    return hasil


@router.get("/paket")
def daftar_paket_admin(user: dict = Depends(current_admin), con=Depends(get_db)):
    return ok(daftar_paket(con))


@router.post("/paket")
def buat_paket(payload: PaketIn, user: dict = Depends(current_admin), con=Depends(get_db)):
    nama = (payload.nama or "").strip()
    harga_paket = float(payload.harga_paket or 0)
    if not nama or harga_paket <= 0 or not payload.item:
        raise ApiError(422, "Nama paket, isi paket, dan harga paket wajib diisi.")
    items = _validasi_item_paket(con, payload.item)
    aktif = (payload.status or "aktif") != "nonaktif"
    deskripsi = (payload.deskripsi or "").strip()
    foto = _foto_valid(payload.foto, FOTO_KATEGORI["Paket"])
    berat_gram = _berat_valid(payload.berat_gram, 250)
    stok = min(int(i["stok"]) // int(i["qty"]) for i in items)

    cur = execute(
        con,
        """
        INSERT INTO produkentity
          (namaproduk, kategori, deskripsi, hargasatuan, stoktersedia, fotoproduk,
           isaktif, ukuran, beratgram)
        VALUES (%s, 'Paket', %s, %s, %s, %s, %s, '1 set', %s)
        RETURNING produkid
        """,
        (nama, deskripsi, harga_paket, stok, foto, aktif, berat_gram),
    )
    produk_id = int(cur.fetchone()[0])
    cur = execute(
        con,
        """
        INSERT INTO paketentity
          (produkid, namapaket, deskripsi, hargapaket, fotopaket, isaktif, tampildiberanda)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        RETURNING paketid
        """,
        (produk_id, nama, deskripsi, harga_paket, foto, aktif, bool(payload.tampil_beranda)),
    )
    paket_id = int(cur.fetchone()[0])
    for it in items:
        execute(
            con,
            "INSERT INTO paketitementity (paketid, produkid, jumlah) VALUES (%s, %s, %s)",
            (paket_id, it["produk_id"], it["qty"]),
        )
    sinkron_stok_paket(con)
    return ok(daftar_paket(con, "WHERE pk.paketid = %s", (paket_id,))[0])


@router.patch("/paket/{paket_id}")
def ubah_paket(
    paket_id: int,
    payload: PaketPatchIn,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    lama = fetch_one(
        con,
        """
        SELECT paketid, produkid, namapaket, deskripsi, hargapaket,
               tampildiberanda, isaktif
        FROM paketentity WHERE paketid = %s
        """,
        (paket_id,),
    )
    if not lama:
        raise ApiError(404, "Paket tidak ditemukan.")

    nama = (payload.nama if payload.nama is not None else lama["namapaket"] or "").strip()
    if not nama:
        raise ApiError(422, "Nama paket, isi paket, dan harga paket wajib diisi.")
    harga_paket = (
        float(payload.harga_paket) if payload.harga_paket is not None else float(angka(lama["hargapaket"]))
    )
    if harga_paket <= 0:
        raise ApiError(422, "Nama paket, isi paket, dan harga paket wajib diisi.")
    aktif = lama["isaktif"] if payload.status is None else payload.status != "nonaktif"
    beranda = lama["tampildiberanda"] if payload.tampil_beranda is None else bool(payload.tampil_beranda)
    deskripsi = (payload.deskripsi if payload.deskripsi is not None else lama["deskripsi"] or "").strip()
    produk_lama = fetch_one(
        con,
        "SELECT fotoproduk AS foto, beratgram AS berat_gram FROM produkentity WHERE produkid = %s",
        (int(lama["produkid"]),),
    )
    foto = (
        _foto_valid(payload.foto, FOTO_KATEGORI["Paket"])
        if payload.foto is not None
        else ((produk_lama or {}).get("foto") or FOTO_KATEGORI["Paket"])
    )
    berat_gram = _berat_valid(
        payload.berat_gram, int((produk_lama or {}).get("berat_gram") or 250)
    )

    if payload.item:
        items = _validasi_item_paket(con, payload.item)
        execute(con, "DELETE FROM paketitementity WHERE paketid = %s", (paket_id,))
        for it in items:
            execute(
                con,
                "INSERT INTO paketitementity (paketid, produkid, jumlah) VALUES (%s, %s, %s)",
                (paket_id, it["produk_id"], it["qty"]),
            )
    execute(
        con,
        """
        UPDATE paketentity
        SET namapaket = %s, deskripsi = %s, hargapaket = %s, tampildiberanda = %s,
            isaktif = %s, fotopaket = %s
        WHERE paketid = %s
        """,
        (nama, deskripsi, harga_paket, beranda, aktif, foto, paket_id),
    )
    execute(
        con,
        """
        UPDATE produkentity
        SET namaproduk = %s, deskripsi = %s, hargasatuan = %s, isaktif = %s,
            fotoproduk = %s, beratgram = %s
        WHERE produkid = %s
        """,
        (nama, deskripsi, harga_paket, aktif, foto, berat_gram, int(lama["produkid"])),
    )
    sinkron_stok_paket(con)
    return ok(daftar_paket(con, "WHERE pk.paketid = %s", (paket_id,))[0])


@router.delete("/paket/{paket_id}")
def hapus_paket(paket_id: int, user: dict = Depends(current_admin), con=Depends(get_db)):
    lama = fetch_one(
        con,
        "SELECT paketid, produkid FROM paketentity WHERE paketid = %s",
        (paket_id,),
    )
    if not lama:
        raise ApiError(404, "Paket tidak ditemukan.")
    produk_id = int(lama["produkid"])
    execute(con, "DELETE FROM paketentity WHERE paketid = %s", (paket_id,))
    dipakai = fetch_value(
        con,
        """
        SELECT EXISTS (SELECT 1 FROM itempesananentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM mutasistokentity WHERE produkid = %s)
            OR EXISTS (SELECT 1 FROM paketitementity WHERE produkid = %s)
        """,
        (produk_id, produk_id, produk_id),
    )
    if dipakai:
        execute(con, "UPDATE produkentity SET isaktif = false WHERE produkid = %s", (produk_id,))
    else:
        execute(con, "DELETE FROM produkentity WHERE produkid = %s", (produk_id,))
    sinkron_stok_paket(con)
    return ok(None, message="Paket dihapus.")


# ------------------------------------------------------------ kelola pesanan

@router.get("/pesanan")
def daftar_pesanan_admin(
    status: str | None = None,
    q: str | None = None,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    jalankan_tugas_otomatis(con)
    rows = fetch_rows(
        con,
        PESANAN_SELECT + " ORDER BY p.tanggaltransaksi DESC, p.transaksiid DESC",
    )
    data = _peta_pesanan(con, rows)
    if status:
        data = [d for d in data if d["status"] == status]
    kata = (q or "").strip().lower()
    if kata:
        data = [
            d
            for d in data
            if kata in d["kode"].lower()
            or kata in (d.get("nama_pembeli") or "").lower()
            or kata in (d.get("email_pembeli") or "").lower()
        ]
    return ok(data)


@router.get("/pesanan/{kode}")
def detail_pesanan_admin(
    kode: str,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    jalankan_tugas_otomatis(con)
    rows = fetch_rows(con, PESANAN_SELECT + " WHERE p.transaksiid = %s", (kode,))
    if not rows:
        raise ApiError(404, "Pesanan tidak ditemukan.")
    return ok(_peta_pesanan(con, rows)[0])


@router.patch("/pesanan/{kode}/resi")
def input_resi(
    kode: str,
    payload: ResiIn,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    jalankan_tugas_otomatis(con)
    resi = (payload.nomor_resi or "").strip()
    if not resi:
        raise ApiError(422, "Nomor resi pengiriman wajib diisi")

    r = fetch_one(
        con,
        """
        SELECT p.statuspesanan AS status, pb.statuspembayaran AS status_bayar
        FROM pesananentity p
        JOIN pembayaranentity pb ON pb.transaksiid = p.transaksiid
        WHERE p.transaksiid = %s
        FOR UPDATE OF p
        """,
        (kode,),
    )
    if not r:
        raise ApiError(404, "Pesanan tidak ditemukan.")
    if r["status"] == "Menunggu Pembayaran" or r["status_bayar"] != "Berhasil":
        raise ApiError(409, "Pesanan belum dibayar lunas.")
    if r["status"] == "Dalam Pengiriman":
        raise ApiError(409, "Pesanan sudah dalam pengiriman.")
    if r["status"] == "Selesai":
        raise ApiError(409, "Pesanan sudah selesai.")
    if r["status"] == "Dibatalkan":
        raise ApiError(409, "Pesanan sudah dibatalkan.")
    if r["status"] != "Diproses":
        raise ApiError(409, "Status pesanan tidak dapat diubah.")

    cur = execute(
        con,
        """
        UPDATE pesananentity
        SET nomorresi = %s, tanggalresidiinput = now(), statuspesanan = 'Dalam Pengiriman'
        WHERE transaksiid = %s AND statuspesanan = 'Diproses'
        """,
        (resi, kode),
    )
    if cur.rowcount == 0:
        raise ApiError(409, "Status pesanan sudah berubah.")
    rows = fetch_rows(con, PESANAN_SELECT + " WHERE p.transaksiid = %s", (kode,))
    return ok(_peta_pesanan(con, rows)[0])


@router.post("/pesanan/{kode}/batalkan")
def batalkan_pesanan_admin(
    kode: str,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    jalankan_tugas_otomatis(con)
    r = fetch_one(
        con,
        """
        SELECT p.statuspesanan AS status, pb.statuspembayaran AS status_bayar
        FROM pesananentity p
        JOIN pembayaranentity pb ON pb.transaksiid = p.transaksiid
        WHERE p.transaksiid = %s
        FOR UPDATE OF p
        """,
        (kode,),
    )
    if not r:
        raise ApiError(404, "Pesanan tidak ditemukan.")
    if r["status"] != "Menunggu Pembayaran":
        raise ApiError(409, "Hanya pesanan yang menunggu pembayaran yang dapat dibatalkan.")
    if r["status_bayar"] == "Berhasil":
        raise ApiError(409, "Pesanan sudah dibayar.")
    execute(
        con,
        "UPDATE pesananentity SET statuspesanan = 'Dibatalkan' WHERE transaksiid = %s",
        (kode,),
    )
    execute(
        con,
        "UPDATE pembayaranentity SET statuspembayaran = 'Kedaluwarsa' WHERE transaksiid = %s AND statuspembayaran = 'Menunggu'",
        (kode,),
    )
    rows = fetch_rows(con, PESANAN_SELECT + " WHERE p.transaksiid = %s", (kode,))
    return ok(_peta_pesanan(con, rows)[0], message="Pesanan dibatalkan.")


# ------------------------------------------------------------------- laporan

@router.get("/laporan")
def laporan(
    jenis: str = "mutasi",
    dari: str | None = None,
    sampai: str | None = None,
    kategori: str | None = None,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    def _tgl(teks: str | None) -> date | None:
        if not teks:
            return None
        try:
            return date.fromisoformat(teks.strip())
        except ValueError as exc:
            raise ApiError(422, "Format tanggal tidak valid.") from exc

    dari_d = _tgl(dari)
    sampai_d = _tgl(sampai)
    if dari_d and sampai_d and dari_d > sampai_d:
        raise ApiError(422, "Tanggal awal tidak boleh lebih besar dari tanggal akhir.")

    rows = fetch_rows(
        con,
        """
        SELECT m.mutasiid AS id, m.produkid, p.namaproduk AS produk, p.kategori,
               m.jenismutasi AS jenis, m.jumlah, m.keterangan,
               to_char(m.tanggalmutasi AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS tanggal,
               p.stoktersedia AS stok_sekarang
        FROM mutasistokentity m
        JOIN produkentity p ON p.produkid = m.produkid
        ORDER BY m.produkid, m.tanggalmutasi, m.mutasiid
        """,
    )
    per_produk: dict[int, list[dict]] = {}
    for r in rows:
        per_produk.setdefault(int(r["produkid"]), []).append(r)
    sisa: dict[int, int] = {}
    for group in per_produk.values():
        nets = [int(r["jumlah"]) if r["jenis"] == "Masuk" else -int(r["jumlah"]) for r in group]
        berjalan = int(group[-1]["stok_sekarang"]) - sum(nets)
        for r, net in zip(group, nets):
            berjalan += net
            sisa[int(r["id"])] = berjalan

    baris = []
    for r in rows:
        if jenis == "masuk" and r["jenis"] != "Masuk":
            continue
        if jenis == "penjualan" and r["jenis"] != "Penjualan":
            continue
        if jenis == "keluar" and r["jenis"] != "Keluar non-penjualan":
            continue
        if dari_d or sampai_d:
            tgl = date.fromisoformat(r["tanggal"])
            if dari_d and tgl < dari_d:
                continue
            if sampai_d and tgl > sampai_d:
                continue
        if kategori and r["kategori"] != kategori:
            continue
        baris.append(
            {
                "id": int(r["id"]),
                "tanggal": r["tanggal"],
                "produk": r["produk"],
                "jenis": r["jenis"],
                "masuk": int(r["jumlah"]) if r["jenis"] == "Masuk" else None,
                "keluar": None if r["jenis"] == "Masuk" else int(r["jumlah"]),
                "keterangan": r["keterangan"] or "",
                "sisa_stok": sisa[int(r["id"])],
            }
        )

    ringkasan = {
        "masuk": sum(b["masuk"] or 0 for b in baris),
        "keluar": sum(b["keluar"] or 0 for b in baris),
        "jumlah_baris": len(baris),
    }
    return ok({"ringkasan": ringkasan, "baris": baris})


@router.get("/laporan/omset")
def laporan_omset(user: dict = Depends(current_admin), con=Depends(get_db)):
    hari_ini = datetime.now(JAKARTA).date()
    bulan_list: list[str] = []
    tahun, bulan = hari_ini.year, hari_ini.month
    for _ in range(6):
        bulan_list.append(f"{tahun:04d}-{bulan:02d}")
        bulan -= 1
        if bulan == 0:
            bulan = 12
            tahun -= 1
    bulan_list.reverse()

    rows = fetch_rows(
        con,
        """
        SELECT to_char(pb.waktubayar AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS bulan,
               COUNT(i.itempesananid) AS baris_penjualan,
               COALESCE(SUM(i.jumlah), 0) AS unit_terjual,
               COALESCE(SUM(i.hargasatuan * i.jumlah), 0) AS omset
        FROM pembayaranentity pb
        JOIN pesananentity p ON p.transaksiid = pb.transaksiid
        LEFT JOIN itempesananentity i ON i.transaksiid = p.transaksiid
        WHERE pb.statuspembayaran = 'Berhasil' AND pb.waktubayar IS NOT NULL
        GROUP BY 1
        """,
    )
    peta = {r["bulan"]: r for r in rows}
    hasil = []
    sebelumnya: int | None = None
    for b in bulan_list:
        r = peta.get(b)
        omset = int(angka(r["omset"])) if r else 0
        baris_penjualan = int(r["baris_penjualan"]) if r else 0
        unit_terjual = int(r["unit_terjual"]) if r else 0
        perubahan = None
        if sebelumnya is not None and sebelumnya > 0:
            perubahan = round((omset - sebelumnya) / sebelumnya * 100)
        hasil.append(
            {
                "bulan": b,
                "baris_penjualan": baris_penjualan,
                "unit_terjual": unit_terjual,
                "omset": omset,
                "perubahan": perubahan,
            }
        )
        sebelumnya = omset
    total = sum(b["omset"] for b in hasil)
    rata_rata = round(total / len(hasil)) if hasil else 0
    tertinggi = max(hasil, key=lambda x: x["omset"]) if hasil else {"omset": 0, "bulan": bulan_list[-1]}
    terakhir = hasil[-1] if hasil else {"omset": 0, "bulan": bulan_list[-1]}
    return ok(
        {
            "total": total,
            "rata_rata": rata_rata,
            "tertinggi": {"nilai": tertinggi["omset"], "bulan": tertinggi["bulan"]},
            "terakhir": {"nilai": terakhir["omset"], "bulan": terakhir["bulan"]},
            "bulan": hasil,
        }
    )


@router.get("/laporan/ekspor")
def ekspor_laporan(
    jenis: str = "mutasi",
    dari: str | None = None,
    sampai: str | None = None,
    kategori: str | None = None,
    user: dict = Depends(current_admin),
    con=Depends(get_db),
):
    """Unduh laporan sebagai berkas .xlsx (R19: ditolak bila data kosong)."""
    kepala_fill = PatternFill("solid", fgColor="1F1813")
    kepala_font = Font(bold=True, color="FFFFFF")

    if jenis == "omset":
        data = laporan_omset(user=user, con=con)["data"]
        if not any(
            b["baris_penjualan"] or b["unit_terjual"] or b["omset"] for b in data["bulan"]
        ):
            raise ApiError(422, "Data laporan tidak ditemukan untuk periode ini")
        wb = Workbook()
        ws = wb.active
        ws.title = "Omset Bulanan"
        ws["A1"] = "Laporan Omset Bulanan"
        ws["A1"].font = Font(bold=True, size=14)
        ws["A3"] = "Total Omset"
        ws["B3"] = data["total"]
        ws["A4"] = "Rata-rata per Bulan"
        ws["B4"] = data["rata_rata"]
        ws["A5"] = "Bulan Tertinggi"
        ws["B5"] = f'{data["tertinggi"]["bulan"]} - {data["tertinggi"]["nilai"]}'
        ws["A6"] = "Bulan Terakhir"
        ws["B6"] = f'{data["terakhir"]["bulan"]} - {data["terakhir"]["nilai"]}'
        headers = ["Bulan", "Baris Penjualan", "Unit Terjual", "Omset", "Perubahan (%)"]
        baris_awal = 8
        for kolom, teks in enumerate(headers, 1):
            sel = ws.cell(row=baris_awal, column=kolom, value=teks)
            sel.font = kepala_font
            sel.fill = kepala_fill
        for i, b in enumerate(data["bulan"], baris_awal + 1):
            nilai = [
                b["bulan"],
                b["baris_penjualan"],
                b["unit_terjual"],
                b["omset"],
                b["perubahan"] if b["perubahan"] is not None else "-",
            ]
            for kolom, isi in enumerate(nilai, 1):
                ws.cell(row=i, column=kolom, value=isi)
        lebar = [12, 17, 14, 16, 16]
        nama_berkas = "Laporan_Omset.xlsx"
    else:
        data = laporan(
            jenis=jenis, dari=dari, sampai=sampai, kategori=kategori, user=user, con=con
        )["data"]
        if not data["baris"]:
            raise ApiError(422, "Data laporan tidak ditemukan untuk periode ini")
        label = {
            "masuk": "Barang Masuk (Restock)",
            "penjualan": "Penjualan Produk",
            "keluar": "Barang Keluar Non-Penjualan",
        }.get(jenis, "Rekapitulasi Mutasi Stok")
        slug = {
            "masuk": "Barang_Masuk",
            "penjualan": "Penjualan",
            "keluar": "Barang_Keluar",
        }.get(jenis, "Mutasi")
        wb = Workbook()
        ws = wb.active
        ws.title = "Laporan"
        ws["A1"] = f"Laporan {label}"
        ws["A1"].font = Font(bold=True, size=14)
        ws["A3"] = "Periode"
        ws["B3"] = f"{dari or 'awal'} s/d {sampai or 'akhir'}"
        ws["A4"] = "Kategori"
        ws["B4"] = kategori or "Semua kategori"
        ws["A5"] = "Masuk"
        ws["B5"] = data["ringkasan"]["masuk"]
        ws["A6"] = "Keluar"
        ws["B6"] = data["ringkasan"]["keluar"]
        ws["A7"] = "Jumlah baris"
        ws["B7"] = data["ringkasan"]["jumlah_baris"]
        headers = [
            "Tanggal",
            "Produk",
            "Jenis Mutasi",
            "Masuk",
            "Keluar",
            "Keterangan",
            "Sisa Stok",
        ]
        baris_awal = 9
        for kolom, teks in enumerate(headers, 1):
            sel = ws.cell(row=baris_awal, column=kolom, value=teks)
            sel.font = kepala_font
            sel.fill = kepala_fill
        for i, b in enumerate(data["baris"], baris_awal + 1):
            nilai = [
                b["tanggal"],
                b["produk"],
                b["jenis"],
                b["masuk"] if b["masuk"] is not None else "",
                b["keluar"] if b["keluar"] is not None else "",
                b["keterangan"],
                b["sisa_stok"],
            ]
            for kolom, isi in enumerate(nilai, 1):
                ws.cell(row=i, column=kolom, value=isi)
        lebar = [12, 30, 22, 10, 10, 34, 11]
        nama_berkas = f"Laporan_{slug}_{dari or 'awal'}_{sampai or 'akhir'}.xlsx"

    for nomor, ukuran in enumerate(lebar, 1):
        ws.column_dimensions[get_column_letter(nomor)].width = ukuran

    buffer = io.BytesIO()
    wb.save(buffer)
    return Response(
        content=buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{nama_berkas}"'},
    )
