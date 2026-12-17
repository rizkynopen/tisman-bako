"""Endpoint checkout, pembayaran QRIS, dan pesanan pembeli."""

from __future__ import annotations

import logging
from decimal import Decimal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .. import config, midtrans
from ..db import execute, fetch_one, fetch_rows, fetch_value, get_db
from ..errors import ApiError, ok
from ..mappers import FOTO_KATEGORI, FOTO_PLACEHOLDER, angka, iso
from ..ongkir import OngkirError, hitung_tarif_rajaongkir
from ..security import current_pembeli
from ..stok import sinkron_stok_paket
from ..wilayah import validasi as validasi_wilayah

router = APIRouter(tags=["transaksi"])
logger = logging.getLogger("tisman.transaksi")

KURIR_VALID = ("J&T Reguler", "JNE Reguler")


# ---------------------------------------------------------------- model input

class BarisOpsiIn(BaseModel):
    produk_id: int
    qty: int = 1


class BarisIn(BaseModel):
    produk_id: int
    varian_id: int | None = None
    # Kompatibilitas keranjang lama: teks varian "50g · Original" bila varian_id belum ada.
    varian_nama: str | None = None
    qty: int = 1
    opsi: list[BarisOpsiIn] = Field(default_factory=list)


class RingkasanIn(BaseModel):
    items: list[BarisIn] = Field(default_factory=list)
    kurir: str = "J&T Reguler"
    kota: str = ""
    kode_pos: str = "28111"


class PesananIn(RingkasanIn):
    alamat: str = ""
    setuju_tnc: bool = False
    alamat_id: int | None = None
    dari_keranjang: bool = False


# -------------------------------------------------------------------- helper

def _tarif_zona(kurir: str, kode_pos: str) -> int:
    if kurir not in KURIR_VALID:
        raise ApiError(422, "Kurir tidak dikenal.")
    zona_a = (kode_pos or "").strip() == "28111"
    if kurir == "J&T Reguler":
        return 10000 if zona_a else 12000
    return 12000 if zona_a else 14000


def hitung_ongkir(kurir: str, kode_pos: str, kota: str = "", berat_gram: int = 0) -> int:
    if kurir not in KURIR_VALID:
        raise ApiError(422, "Kurir tidak dikenal.")
    if config.RAJAONGKIR_AKTIF and berat_gram > 0:
        try:
            return hitung_tarif_rajaongkir(kurir, kota, kode_pos, berat_gram)
        except OngkirError as exc:
            logger.warning("RajaOngkir gagal, memakai tabel zona: %s", exc)
    return _tarif_zona(kurir, kode_pos)


def jalankan_tugas_otomatis(con) -> None:
    """Batalkan pesanan lewat 15 menit; selesaikan otomatis 7 hari setelah resi."""
    kedaluwarsa = fetch_rows(
        con,
        """
        SELECT pb.transaksiid AS kode
        FROM pembayaranentity pb
        JOIN pesananentity ps ON ps.transaksiid = pb.transaksiid
        WHERE pb.statuspembayaran = 'Menunggu'
          AND ps.statuspesanan = 'Menunggu Pembayaran'
          AND pb.bataswaktu15menit <= now()
        """,
    )
    for r in kedaluwarsa:
        execute(
            con,
            "UPDATE pembayaranentity SET statuspembayaran = 'Kedaluwarsa' WHERE transaksiid = %s AND statuspembayaran = 'Menunggu'",
            (r["kode"],),
        )
        execute(
            con,
            "UPDATE pesananentity SET statuspesanan = 'Dibatalkan' WHERE transaksiid = %s AND statuspesanan = 'Menunggu Pembayaran'",
            (r["kode"],),
        )
        if config.MIDTRANS_AKTIF:
            midtrans.batalkan_transaksi(r["kode"])
    execute(
        con,
        """
        UPDATE pesananentity
        SET statuspesanan = 'Selesai'
        WHERE statuspesanan = 'Dalam Pengiriman'
          AND tanggalresidiinput IS NOT NULL
          AND tanggalresidiinput <= now() - interval '7 days'
        """,
    )


def _siapkan_baris(con, b: BarisIn, periksa_stok: bool) -> dict:
    qty = int(b.qty)
    if qty <= 0:
        raise ApiError(422, "Jumlah pesanan tidak valid.")
    p = fetch_one(
        con,
        """
        SELECT produkid AS id, namaproduk AS nama, kategori, hargasatuan AS harga,
               stoktersedia AS stok, isaktif AS aktif, varianberat, varianrasa,
               beratgram AS berat_produk
        FROM produkentity WHERE produkid = %s
        """,
        (int(b.produk_id),),
    )
    if not p or not p["aktif"]:
        nama = p["nama"] if p else "produk"
        raise ApiError(409, f"Stok {nama} tidak mencukupi (tersisa 0).")

    jumlah_varian = int(
        fetch_value(
            con,
            "SELECT count(*) FROM produkvarianentity WHERE produkid = %s AND isaktif = true",
            (int(p["id"]),),
        )
        or 0
    )
    v = None
    if b.varian_id is not None:
        v = fetch_one(
            con,
            """
            SELECT varianid AS id, berat, rasa, harga, stok, isaktif AS aktif,
                   beratgram AS berat_varian
            FROM produkvarianentity
            WHERE varianid = %s AND produkid = %s
            """,
            (int(b.varian_id), int(p["id"])),
        )
        if not v or not v["aktif"]:
            raise ApiError(422, "Varian produk tidak ditemukan.")
    elif jumlah_varian > 0:
        nama_varian = (b.varian_nama or "").strip()
        if not nama_varian:
            # Item dari tombol "+ Tambah" di kartu produk (atau keranjang lama)
            # belum memilih varian: pilih varian aktif yang tersedia secara otomatis.
            v = fetch_one(
                con,
                """
                SELECT varianid AS id, berat, rasa, harga, stok, isaktif AS aktif,
                       beratgram AS berat_varian
                FROM produkvarianentity
                WHERE produkid = %s AND isaktif = true
                ORDER BY (stok > 0) DESC, varianid
                LIMIT 1
                """,
                (int(p["id"]),),
            )
            if not v:
                raise ApiError(422, "Varian produk tidak tersedia.")
        else:
            bagian = [x.strip() for x in nama_varian.split("·")]
            berat = bagian[0] if bagian else ""
            rasa = bagian[1] if len(bagian) > 1 else ""
            v = fetch_one(
                con,
                """
                SELECT varianid AS id, berat, rasa, harga, stok, isaktif AS aktif,
                       beratgram AS berat_varian
                FROM produkvarianentity
                WHERE produkid = %s AND isaktif = true
                  AND lower(coalesce(berat, '')) = lower(%s)
                  AND lower(coalesce(rasa, '')) = lower(%s)
                LIMIT 1
                """,
                (int(p["id"]), berat, rasa),
            )
            if not v:
                raise ApiError(422, "Varian produk tidak ditemukan.")

    harga = angka(v["harga"]) if v else angka(p["harga"])
    stok = int(v["stok"]) if v else int(p["stok"])
    if periksa_stok and qty > stok:
        raise ApiError(409, f"Stok {p['nama']} tidak mencukupi (tersisa {stok}).")

    opsi: list[dict] = []
    for o in b.opsi:
        op = fetch_one(
            con,
            """
            SELECT produkid AS id, namaproduk AS nama, hargasatuan AS harga,
                   stoktersedia AS stok, isaktif AS aktif, beratgram AS berat_opsi
            FROM produkentity WHERE produkid = %s
            """,
            (int(o.produk_id),),
        )
        oqty = int(o.qty)
        if not op or not op["aktif"] or oqty <= 0:
            raise ApiError(422, "Komponen tambahan tidak valid.")
        if periksa_stok and oqty > int(op["stok"]):
            raise ApiError(409, f"Stok {op['nama']} tidak mencukupi (tersisa {int(op['stok'])}).")
        opsi.append(
            {
                "produk_id": int(op["id"]),
                "nama": op["nama"],
                "harga": angka(op["harga"]),
                "qty": oqty,
                "berat_gram": int(op["berat_opsi"] or 0),
            }
        )

    berat_gram = 0
    if v and v.get("berat_varian") is not None:
        berat_gram = int(v["berat_varian"])
    elif p.get("berat_produk") is not None:
        berat_gram = int(p["berat_produk"])

    return {
        "produk_id": int(p["id"]),
        "nama": p["nama"],
        "harga": harga,
        "qty": qty,
        "varian_id": int(v["id"]) if v else None,
        "varian_berat": (v["berat"] if v else p["varianberat"]) or None,
        "varian_rasa": (v["rasa"] if v else p["varianrasa"]) or None,
        "opsi": opsi,
        "stok": stok,
        "berat_gram": berat_gram,
    }


def _hitung_subtotal(baris: list[dict]) -> int:
    return sum(
        b["harga"] * b["qty"] + sum(o["harga"] * o["qty"] for o in b["opsi"])
        for b in baris
    )


def _berat_total(baris: list[dict]) -> int:
    total = 0
    for b in baris:
        total += int(b["berat_gram"]) * int(b["qty"])
        for o in b["opsi"]:
            total += int(o["berat_gram"]) * int(o["qty"])
    return total


def _pilih_alamat(con, user_id: int, alamat_id: int | None, teks: str) -> dict:
    if alamat_id is not None:
        a = fetch_one(
            con,
            """
            SELECT alamatid AS id, alamatlengkap, kotakabupaten, kodepos, isutama
            FROM alamatentity WHERE alamatid = %s AND userid = %s
            """,
            (alamat_id, user_id),
        )
        if not a:
            raise ApiError(422, "Alamat pengiriman belum lengkap.")
        return a

    rows = fetch_rows(
        con,
        """
        SELECT alamatid AS id, alamatlengkap, kotakabupaten, kodepos, isutama
        FROM alamatentity WHERE userid = %s
        ORDER BY isutama DESC, alamatid
        """,
        (user_id,),
    )
    if not rows:
        raise ApiError(422, "Alamat pengiriman belum lengkap.")
    teks = (teks or "").strip()
    if teks:
        for a in rows:
            alamat = (a["alamatlengkap"] or "").strip()
            if alamat and teks.startswith(alamat):
                return a
    for a in rows:
        if a["isutama"]:
            return a
    return rows[0]


PESANAN_SELECT = """
SELECT p.transaksiid AS kode, p.userid, p.statuspesanan AS status,
       p.kurirdipilih AS kurir, p.ongkoskirim AS ongkir, p.totalbayar AS total,
       p.nomorresi AS nomor_resi, p.tanggalresidiinput AS tanggal_resi,
       p.tanggaltransaksi AS dibuat,
       a.alamatlengkap, a.kotakabupaten, a.kodepos,
       u.namalengkap AS nama_pembeli, u.email AS email_pembeli,
       pb.bataswaktu15menit AS batas, pb.statuspembayaran AS status_bayar
FROM pesananentity p
JOIN alamatentity a ON a.alamatid = p.alamatpengirimanid
JOIN userentity u ON u.userid = p.userid
LEFT JOIN pembayaranentity pb ON pb.transaksiid = p.transaksiid
"""


def _peta_pesanan(con, rows: list[dict]) -> list[dict]:
    if not rows:
        return []
    kode_list = [r["kode"] for r in rows]
    ph = ",".join(["%s"] * len(kode_list))

    item_rows = fetch_rows(
        con,
        f"""
        SELECT i.itempesananid AS id, i.transaksiid, i.namaproduk, i.hargasatuan,
               i.jumlah, i.varianberat, i.varianrasa,
               pr.ukuran, pr.fotoproduk, pr.kategori
        FROM itempesananentity i
        LEFT JOIN produkentity pr ON pr.produkid = i.produkid
        WHERE i.transaksiid IN ({ph})
        ORDER BY i.itempesananid
        """,
        tuple(kode_list),
    )
    opsi_rows = fetch_rows(
        con,
        f"""
        SELECT i.transaksiid, o.namaproduk, o.hargasatuan, o.jumlah,
               pr.ukuran, pr.fotoproduk, pr.kategori
        FROM opsipesananentity o
        JOIN itempesananentity i ON i.itempesananid = o.itempesananid
        LEFT JOIN produkentity pr ON pr.produkid = o.produkid
        WHERE i.transaksiid IN ({ph})
        ORDER BY o.opsipesananid
        """,
        tuple(kode_list),
    )
    item_per: dict[str, list[dict]] = {}
    for it in item_rows:
        varian = None
        if it.get("varianberat") or it.get("varianrasa"):
            varian = " · ".join(x for x in (it.get("varianberat"), it.get("varianrasa")) if x)
        item_per.setdefault(it["transaksiid"], []).append(
            {
                "nama": it["namaproduk"],
                "ukuran": it["ukuran"] or "",
                "varian": varian,
                "harga": angka(it["hargasatuan"]),
                "qty": int(it["jumlah"]),
                "foto": it["fotoproduk"]
                or FOTO_KATEGORI.get(it["kategori"], FOTO_PLACEHOLDER),
            }
        )
    opsi_per: dict[str, list[dict]] = {}
    for it in opsi_rows:
        opsi_per.setdefault(it["transaksiid"], []).append(
            {
                "nama": it["namaproduk"],
                "ukuran": it["ukuran"] or "",
                "varian": None,
                "harga": angka(it["hargasatuan"]),
                "qty": int(it["jumlah"]),
                "foto": it["fotoproduk"]
                or FOTO_KATEGORI.get(it["kategori"], FOTO_PLACEHOLDER),
            }
        )

    hasil: list[dict] = []
    for r in rows:
        alamat = ", ".join(
            x
            for x in (
                r["alamatlengkap"] or "",
                ((r["kotakabupaten"] or "") + " " + (r["kodepos"] or "")).strip(),
            )
            if x
        )
        hasil.append(
            {
                "kode": r["kode"],
                "status": r["status"],
                "kurir": r["kurir"],
                "ongkir": angka(r["ongkir"]),
                "subtotal": angka(r["total"]) - angka(r["ongkir"]),
                "total": angka(r["total"]),
                "alamat": alamat,
                "dibuat_at": iso(r["dibuat"]),
                "batas_bayar_at": iso(r["batas"] or r["dibuat"]),
                "nomor_resi": r["nomor_resi"],
                "tanggal_resi": iso(r["tanggal_resi"]),
                "status_pembayaran": r["status_bayar"],
                "nama_pembeli": r["nama_pembeli"],
                "email_pembeli": r["email_pembeli"],
                "item": item_per.get(r["kode"], []) + opsi_per.get(r["kode"], []),
            }
        )
    return hasil


# ------------------------------------------------------------------ endpoint

@router.post("/checkout/ringkasan")
def ringkasan(payload: RingkasanIn, user: dict = Depends(current_pembeli), con=Depends(get_db)):
    baris = [_siapkan_baris(con, b, periksa_stok=False) for b in payload.items]
    subtotal = _hitung_subtotal(baris)
    if not (payload.kode_pos or "").strip() or not (payload.kota or "").strip():
        raise ApiError(422, "Lengkapi kota dan kode pos alamat pengiriman.")
    lokasi = validasi_wilayah(payload.kota, payload.kode_pos)
    if lokasi is None:
        raise ApiError(422, "Kota dan kode pos tidak sesuai dengan data wilayah Indonesia.")
    ongkir = hitung_ongkir(
        payload.kurir, payload.kode_pos, lokasi["kota"], _berat_total(baris)
    )
    return ok({"subtotal": subtotal, "ongkir": ongkir, "total": subtotal + ongkir})


@router.post("/checkout/pesanan")
def buat_pesanan(payload: PesananIn, user: dict = Depends(current_pembeli), con=Depends(get_db)):
    if payload.setuju_tnc is not True:
        raise ApiError(422, "Centang syarat & ketentuan untuk melanjutkan.")
    if (payload.alamat or "").strip() == "" and payload.alamat_id is None:
        raise ApiError(422, "Alamat pengiriman belum lengkap.")
    if payload.kurir not in KURIR_VALID:
        raise ApiError(422, "Kurir tidak dikenal.")
    if not payload.items:
        raise ApiError(422, "Pesanan tidak memiliki item.")

    user_id = int(user["id"])
    alamat = _pilih_alamat(con, user_id, payload.alamat_id, payload.alamat)
    kode_pos = (payload.kode_pos or alamat["kodepos"] or "").strip()
    kota = (alamat["kotakabupaten"] or "").strip()
    if not kode_pos or not kota:
        raise ApiError(422, "Lengkapi kota dan kode pos alamat pengiriman.")
    lokasi = validasi_wilayah(kota, kode_pos)
    if lokasi is None:
        raise ApiError(422, "Kota dan kode pos tidak sesuai dengan data wilayah Indonesia.")
    kota = lokasi["kota"]

    baris = [_siapkan_baris(con, b, periksa_stok=True) for b in payload.items]
    subtotal = _hitung_subtotal(baris)
    ongkir = hitung_ongkir(payload.kurir, kode_pos, kota, _berat_total(baris))
    total = subtotal + ongkir

    cur = execute(
        con,
        """
        INSERT INTO pesananentity
          (userid, alamatpengirimanid, kurirdipilih, statuspesanan, totalbayar, ongkoskirim)
        VALUES (%s, %s, %s, 'Menunggu Pembayaran', %s, %s)
        RETURNING transaksiid
        """,
        (user_id, int(alamat["id"]), payload.kurir, total, ongkir),
    )
    kode = str(cur.fetchone()[0])

    for info in baris:
        cur_item = execute(
            con,
            """
            INSERT INTO itempesananentity
              (transaksiid, produkid, namaproduk, hargasatuan, jumlah,
               varianberat, varianrasa, varianid)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING itempesananid
            """,
            (
                kode,
                info["produk_id"],
                info["nama"],
                info["harga"],
                info["qty"],
                info["varian_berat"],
                info["varian_rasa"],
                info["varian_id"],
            ),
        )
        item_id = int(cur_item.fetchone()[0])
        for o in info["opsi"]:
            execute(
                con,
                """
                INSERT INTO opsipesananentity
                  (itempesananid, produkid, namaproduk, hargasatuan, jumlah)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (item_id, o["produk_id"], o["nama"], o["harga"], o["qty"]),
            )

    cur_bayar = execute(
        con,
        """
        INSERT INTO pembayaranentity (transaksiid, metodebayar, kodeqris, nominaltagihan)
        VALUES (%s, 'QRIS', %s, %s)
        RETURNING bataswaktu15menit
        """,
        (kode, f"QRIS-{kode}", total),
    )
    batas = cur_bayar.fetchone()[0]
    if config.MIDTRANS_AKTIF:
        try:
            respons_qris = midtrans.buat_qris(kode, int(total))
            qr_url = midtrans.url_qr(respons_qris)
            if not qr_url:
                raise midtrans.MidtransError("URL QRIS tidak ditemukan pada respons Midtrans.")
        except midtrans.MidtransError as exc:
            logger.warning("Gagal membuat QRIS Midtrans untuk %s: %s", kode, exc)
            raise ApiError(502, "Gagal membuat pembayaran QRIS. Coba lagi.") from exc
        execute(
            con,
            "UPDATE pembayaranentity SET kodeqris = %s WHERE transaksiid = %s",
            (qr_url, kode),
        )
    if payload.dari_keranjang:
        execute(
            con,
            """
            DELETE FROM itemkeranjangentity i
            USING keranjangentity k
            WHERE i.keranjangid = k.keranjangid AND k.useridorsessionid = %s
            """,
            (user_id,),
        )
    return ok({"kode": kode, "total": angka(total), "batas_bayar_at": iso(batas)})


@router.get("/pembayaran/{kode}")
def instruksi_pembayaran(
    kode: str, user: dict = Depends(current_pembeli), con=Depends(get_db)
):
    jalankan_tugas_otomatis(con)
    r = fetch_one(
        con,
        """
        SELECT p.transaksiid AS kode, p.totalbayar AS total,
               p.statuspesanan AS status, pb.bataswaktu15menit AS batas,
               pb.kodeqris AS kode_qris
        FROM pesananentity p
        LEFT JOIN pembayaranentity pb ON pb.transaksiid = p.transaksiid
        WHERE p.transaksiid = %s AND p.userid = %s
        """,
        (kode, int(user["id"])),
    )
    if not r:
        raise ApiError(404, "Pesanan tidak ditemukan.")
    qr_url = (
        str(r["kode_qris"])
        if config.MIDTRANS_AKTIF
        and str(r["kode_qris"] or "").startswith(("http://", "https://"))
        else None
    )
    return ok(
        {
            "kode": r["kode"],
            "total": angka(r["total"]),
            "batas_bayar_at": iso(r["batas"]),
            "status": r["status"],
            "qr_url": qr_url,
            "mode": "midtrans" if config.MIDTRANS_AKTIF else "manual",
        }
    )


def _proses_pelunasan(con, kode: str, pembayaran_id: int) -> None:
    """Tandai lunas + potong stok; pemanggil wajib memegang lock baris pembayaran."""
    items = fetch_rows(
        con,
        """
        SELECT i.itempesananid AS id, i.produkid, i.jumlah, i.varianid, i.namaproduk
        FROM itempesananentity i
        WHERE i.transaksiid = %s
        ORDER BY i.itempesananid
        """,
        (kode,),
    )
    for it in items:
        qty = int(it["jumlah"])
        if it["varianid"] is not None:
            v = fetch_one(
                con,
                "SELECT stok FROM produkvarianentity WHERE varianid = %s",
                (int(it["varianid"]),),
            )
            stok = int(v["stok"]) if v else 0
        else:
            p = fetch_one(
                con,
                "SELECT stoktersedia FROM produkentity WHERE produkid = %s",
                (int(it["produkid"]),),
            )
            stok = int(p["stoktersedia"]) if p else 0
        if qty > stok:
            raise ApiError(409, f"Stok {it['namaproduk']} tidak mencukupi (tersisa {stok}).")

    opsi = fetch_rows(
        con,
        """
        SELECT o.opsipesananid AS id, o.produkid, o.jumlah, o.namaproduk
        FROM opsipesananentity o
        JOIN itempesananentity i ON i.itempesananid = o.itempesananid
        WHERE i.transaksiid = %s
        ORDER BY o.opsipesananid
        """,
        (kode,),
    )
    for o in opsi:
        p = fetch_one(
            con,
            "SELECT stoktersedia FROM produkentity WHERE produkid = %s",
            (int(o["produkid"]),),
        )
        stok = int(p["stoktersedia"]) if p else 0
        if int(o["jumlah"]) > stok:
            raise ApiError(409, f"Stok {o['namaproduk']} tidak mencukupi (tersisa {stok}).")

    execute(
        con,
        "UPDATE pembayaranentity SET statuspembayaran = 'Berhasil', waktubayar = now() WHERE pembayaranid = %s",
        (pembayaran_id,),
    )
    execute(
        con,
        "UPDATE pesananentity SET statuspesanan = 'Diproses' WHERE transaksiid = %s",
        (kode,),
    )
    for it in items:
        qty = int(it["jumlah"])
        if it["varianid"] is not None:
            cur = execute(
                con,
                "UPDATE produkvarianentity SET stok = stok - %s WHERE varianid = %s AND stok >= %s",
                (qty, int(it["varianid"]), qty),
            )
            if cur.rowcount == 0:
                raise ApiError(409, f"Stok {it['namaproduk']} tidak mencukupi.")
            execute(
                con,
                "UPDATE produkentity SET stoktersedia = GREATEST(stoktersedia - %s, 0) WHERE produkid = %s",
                (qty, int(it["produkid"])),
            )
        else:
            cur = execute(
                con,
                "UPDATE produkentity SET stoktersedia = stoktersedia - %s WHERE produkid = %s AND stoktersedia >= %s",
                (qty, int(it["produkid"]), qty),
            )
            if cur.rowcount == 0:
                raise ApiError(409, f"Stok {it['namaproduk']} tidak mencukupi.")
        execute(
            con,
            """
            INSERT INTO mutasistokentity
              (produkid, jenismutasi, jumlah, keterangan, namapemasok, dicatatoleh)
            VALUES (%s, 'Penjualan', %s, %s, NULL, NULL)
            """,
            (int(it["produkid"]), qty, f"Pesanan {kode}"),
        )
    for o in opsi:
        qty = int(o["jumlah"])
        cur = execute(
            con,
            "UPDATE produkentity SET stoktersedia = stoktersedia - %s WHERE produkid = %s AND stoktersedia >= %s",
            (qty, int(o["produkid"]), qty),
        )
        if cur.rowcount == 0:
            raise ApiError(409, f"Stok {o['namaproduk']} tidak mencukupi.")
        execute(
            con,
            """
            INSERT INTO mutasistokentity
              (produkid, jenismutasi, jumlah, keterangan, namapemasok, dicatatoleh)
            VALUES (%s, 'Penjualan', %s, %s, NULL, NULL)
            """,
            (int(o["produkid"]), qty, f"Pesanan {kode} (opsi)"),
        )
    sinkron_stok_paket(con)


@router.post("/pembayaran/{kode}/konfirmasi")
def konfirmasi_pembayaran(kode: str, user: dict = Depends(current_pembeli), con=Depends(get_db)):
    row = fetch_one(
        con,
        """
        SELECT p.transaksiid AS kode, p.userid, p.statuspesanan AS status,
               pb.pembayaranid, pb.statuspembayaran AS status_bayar,
               (pb.bataswaktu15menit <= now()) AS lewat
        FROM pesananentity p
        JOIN pembayaranentity pb ON pb.transaksiid = p.transaksiid
        WHERE p.transaksiid = %s
        FOR UPDATE
        """,
        (kode,),
    )
    if not row or int(row["userid"]) != int(user["id"]):
        raise ApiError(404, "Pesanan tidak ditemukan.")
    if row["status_bayar"] == "Berhasil":
        return ok(None, message="Pembayaran sudah diterima.")
    if row["status"] != "Menunggu Pembayaran" or row["status_bayar"] != "Menunggu":
        raise ApiError(409, "Pesanan sudah dibatalkan.")
    if config.MIDTRANS_AKTIF:
        try:
            status_midtrans = midtrans.cek_status(kode)
        except midtrans.MidtransError as exc:
            logger.warning("Cek status Midtrans gagal untuk %s: %s", kode, exc)
            raise ApiError(502, "Gagal memeriksa status pembayaran. Coba lagi.") from exc
        if midtrans.status_lunas(status_midtrans):
            _proses_pelunasan(con, kode, int(row["pembayaranid"]))
            return ok(None, message="Pembayaran diterima.")
        if midtrans.status_gagal(status_midtrans) or row["lewat"]:
            execute(
                con,
                "UPDATE pembayaranentity SET statuspembayaran = 'Kedaluwarsa' WHERE pembayaranid = %s",
                (int(row["pembayaranid"]),),
            )
            execute(
                con,
                "UPDATE pesananentity SET statuspesanan = 'Dibatalkan' WHERE transaksiid = %s",
                (kode,),
            )
            if row["lewat"] and not midtrans.status_gagal(status_midtrans):
                midtrans.batalkan_transaksi(kode)
            return JSONResponse(
                status_code=409,
                content={"ok": False, "message": "Batas waktu pembayaran sudah lewat."},
            )
        return JSONResponse(
            status_code=409,
            content={
                "ok": False,
                "message": "Pembayaran belum diterima. Selesaikan pembayaran lalu coba lagi.",
            },
        )
    if row["lewat"]:
        execute(
            con,
            "UPDATE pembayaranentity SET statuspembayaran = 'Kedaluwarsa' WHERE pembayaranid = %s",
            (int(row["pembayaranid"]),),
        )
        execute(
            con,
            "UPDATE pesananentity SET statuspesanan = 'Dibatalkan' WHERE transaksiid = %s",
            (kode,),
        )
        return JSONResponse(
            status_code=409,
            content={"ok": False, "message": "Batas waktu pembayaran sudah lewat."},
        )

    items = fetch_rows(
        con,
        """
        SELECT i.itempesananid AS id, i.produkid, i.jumlah, i.varianid, i.namaproduk
        FROM itempesananentity i
        WHERE i.transaksiid = %s
        ORDER BY i.itempesananid
        """,
        (kode,),
    )
    # Validasi stok sebelum mengubah apa pun.
    for it in items:
        qty = int(it["jumlah"])
        if it["varianid"] is not None:
            v = fetch_one(
                con,
                "SELECT stok FROM produkvarianentity WHERE varianid = %s",
                (int(it["varianid"]),),
            )
            stok = int(v["stok"]) if v else 0
        else:
            p = fetch_one(
                con,
                "SELECT stoktersedia FROM produkentity WHERE produkid = %s",
                (int(it["produkid"]),),
            )
            stok = int(p["stoktersedia"]) if p else 0
        if qty > stok:
            raise ApiError(409, f"Stok {it['namaproduk']} tidak mencukupi (tersisa {stok}).")

    opsi = fetch_rows(
        con,
        """
        SELECT o.opsipesananid AS id, o.produkid, o.jumlah, o.namaproduk
        FROM opsipesananentity o
        JOIN itempesananentity i ON i.itempesananid = o.itempesananid
        WHERE i.transaksiid = %s
        ORDER BY o.opsipesananid
        """,
        (kode,),
    )
    for o in opsi:
        p = fetch_one(
            con,
            "SELECT stoktersedia FROM produkentity WHERE produkid = %s",
            (int(o["produkid"]),),
        )
        stok = int(p["stoktersedia"]) if p else 0
        if int(o["jumlah"]) > stok:
            raise ApiError(409, f"Stok {o['namaproduk']} tidak mencukupi (tersisa {stok}).")

    execute(
        con,
        "UPDATE pembayaranentity SET statuspembayaran = 'Berhasil', waktubayar = now() WHERE pembayaranid = %s",
        (int(row["pembayaranid"]),),
    )
    execute(
        con,
        "UPDATE pesananentity SET statuspesanan = 'Diproses' WHERE transaksiid = %s",
        (kode,),
    )

    for it in items:
        qty = int(it["jumlah"])
        if it["varianid"] is not None:
            cur = execute(
                con,
                "UPDATE produkvarianentity SET stok = stok - %s WHERE varianid = %s AND stok >= %s",
                (qty, int(it["varianid"]), qty),
            )
            if cur.rowcount == 0:
                raise ApiError(409, f"Stok {it['namaproduk']} tidak mencukupi.")
            execute(
                con,
                "UPDATE produkentity SET stoktersedia = GREATEST(stoktersedia - %s, 0) WHERE produkid = %s",
                (qty, int(it["produkid"])),
            )
        else:
            cur = execute(
                con,
                "UPDATE produkentity SET stoktersedia = stoktersedia - %s WHERE produkid = %s AND stoktersedia >= %s",
                (qty, int(it["produkid"]), qty),
            )
            if cur.rowcount == 0:
                raise ApiError(409, f"Stok {it['namaproduk']} tidak mencukupi.")
        execute(
            con,
            """
            INSERT INTO mutasistokentity
              (produkid, jenismutasi, jumlah, keterangan, namapemasok, dicatatoleh)
            VALUES (%s, 'Penjualan', %s, %s, NULL, NULL)
            """,
            (int(it["produkid"]), qty, f"Pesanan {kode}"),
        )

    for o in opsi:
        qty = int(o["jumlah"])
        cur = execute(
            con,
            "UPDATE produkentity SET stoktersedia = stoktersedia - %s WHERE produkid = %s AND stoktersedia >= %s",
            (qty, int(o["produkid"]), qty),
        )
        if cur.rowcount == 0:
            raise ApiError(409, f"Stok {o['namaproduk']} tidak mencukupi.")
        execute(
            con,
            """
            INSERT INTO mutasistokentity
              (produkid, jenismutasi, jumlah, keterangan, namapemasok, dicatatoleh)
            VALUES (%s, 'Penjualan', %s, %s, NULL, NULL)
            """,
            (int(o["produkid"]), qty, f"Pesanan {kode} (opsi)"),
        )

    sinkron_stok_paket(con)
    return ok(None, message="Pembayaran diterima.")


@router.post("/pembayaran/midtrans/notifikasi")
async def midtrans_notifikasi(request: Request, con=Depends(get_db)):
    if not config.MIDTRANS_AKTIF:
        raise ApiError(503, "Midtrans belum dikonfigurasi.")
    try:
        payload = await request.json()
    except Exception as exc:  # noqa: BLE001
        raise ApiError(400, "Payload notifikasi tidak valid.") from exc
    if not isinstance(payload, dict):
        raise ApiError(400, "Payload notifikasi tidak valid.")

    kode = str(payload.get("order_id") or "")
    row = fetch_one(
        con,
        """
        SELECT p.transaksiid AS kode, p.statuspesanan AS status,
               pb.pembayaranid, pb.statuspembayaran AS status_bayar,
               pb.nominaltagihan AS nominal
        FROM pesananentity p
        JOIN pembayaranentity pb ON pb.transaksiid = p.transaksiid
        WHERE p.transaksiid = %s
        FOR UPDATE
        """,
        (kode,),
    )
    if not row:
        # Tombol "Test notification URL" Midtrans mengirim notifikasi contoh
        # yang order_id-nya tidak ada di database. ACK 200 tanpa mengubah data
        # agar tes konektivitas lulus; order nyata tetap wajib signature valid.
        logger.info("Notifikasi Midtrans untuk order tidak dikenal: %s", kode)
        return ok(None, message="Notifikasi diterima.")
    if not midtrans.verifikasi_notifikasi(payload):
        raise ApiError(403, "Signature notifikasi tidak valid.")
    try:
        if Decimal(str(payload.get("gross_amount"))) != Decimal(str(row["nominal"])):
            raise ApiError(400, "Nominal notifikasi tidak sesuai.")
    except (ArithmeticError, ValueError) as exc:
        raise ApiError(400, "Nominal notifikasi tidak valid.") from exc

    status = str(payload.get("transaction_status") or "").lower()
    if status in ("settlement", "capture"):
        if row["status_bayar"] == "Berhasil":
            return ok(None, message="Pembayaran sudah diterima.")
        if row["status"] != "Menunggu Pembayaran" or row["status_bayar"] != "Menunggu":
            logger.warning("Notifikasi lunas diabaikan untuk %s (status %s/%s)", kode, row["status"], row["status_bayar"])
            return ok(None, message="Notifikasi diterima.")
        _proses_pelunasan(con, kode, int(row["pembayaranid"]))
        return ok(None, message="Pembayaran diterima.")
    if status in ("expire", "cancel", "deny", "failure"):
        if row["status_bayar"] == "Menunggu" and row["status"] == "Menunggu Pembayaran":
            execute(
                con,
                "UPDATE pembayaranentity SET statuspembayaran = 'Kedaluwarsa' WHERE pembayaranid = %s",
                (int(row["pembayaranid"]),),
            )
            execute(
                con,
                "UPDATE pesananentity SET statuspesanan = 'Dibatalkan' WHERE transaksiid = %s",
                (kode,),
            )
        return ok(None, message="Notifikasi diterima.")
    return ok(None, message="Notifikasi diterima.")


@router.get("/pesanan")
def daftar_pesanan(user: dict = Depends(current_pembeli), con=Depends(get_db)):
    jalankan_tugas_otomatis(con)
    rows = fetch_rows(
        con,
        PESANAN_SELECT + " WHERE p.userid = %s ORDER BY p.tanggaltransaksi DESC, p.transaksiid DESC",
        (int(user["id"]),),
    )
    return ok(_peta_pesanan(con, rows))


@router.get("/pesanan/{kode}")
def detail_pesanan(kode: str, user: dict = Depends(current_pembeli), con=Depends(get_db)):
    jalankan_tugas_otomatis(con)
    rows = fetch_rows(
        con,
        PESANAN_SELECT + " WHERE p.userid = %s AND p.transaksiid = %s",
        (int(user["id"]), kode),
    )
    if not rows:
        raise ApiError(404, "Pesanan tidak ditemukan.")
    return ok(_peta_pesanan(con, rows)[0])


@router.post("/pesanan/{kode}/terima")
def terima_pesanan(kode: str, user: dict = Depends(current_pembeli), con=Depends(get_db)):
    jalankan_tugas_otomatis(con)
    r = fetch_one(
        con,
        "SELECT statuspesanan AS status FROM pesananentity WHERE transaksiid = %s AND userid = %s",
        (kode, int(user["id"])),
    )
    if not r:
        raise ApiError(404, "Pesanan tidak ditemukan.")
    if r["status"] != "Dalam Pengiriman":
        raise ApiError(409, "Pesanan belum dalam pengiriman.")
    execute(
        con,
        "UPDATE pesananentity SET statuspesanan = 'Selesai' WHERE transaksiid = %s",
        (kode,),
    )
    return ok(None, message="Pesanan ditandai selesai.")
