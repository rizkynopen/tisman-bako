"""Uji integrasi backend memakai satu transaksi yang di-rollback.

Jalankan dari folder BackEnd:
    .venv\\Scripts\\python.exe tes_integrasi.py

Tidak mengubah data permanen: semua request memakai satu koneksi yang
di-rollback di akhir. Hanya sequence (identity/seq_transaksi) yang ikut maju.
"""

from __future__ import annotations

import json
import os
import sys
import uuid
import base64
import hashlib
from pathlib import Path
from datetime import datetime, timezone

os.environ.setdefault("OTP_DEV_CODE", "123456")
os.environ.setdefault("SMTP_HOST", "")
os.environ.setdefault("SMTP_USER", "")
os.environ.setdefault("BREVO_API_KEY", "")
os.environ.setdefault("RAJAONGKIR_API_KEY", "")
os.environ.setdefault("SUPABASE_URL", "")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "")
os.environ.setdefault("MIDTRANS_SERVER_KEY", "")
os.environ.setdefault("MIDTRANS_SIGNATURE_SECRET_KEY", "")

from fastapi.testclient import TestClient

import app.db as db
from app import config
from app.main import app

con = db.buka_koneksi()


def _get_db():
    yield con


app.dependency_overrides[db.get_db] = _get_db

klien_budi = TestClient(app)
klien_admin = TestClient(app)

gagal = 0
berkas_uji: list[Path] = []


def cek(nama: str, kondisi: bool, info: str = "") -> None:
    global gagal
    tanda = "OK  " if kondisi else "GAGAL"
    if not kondisi:
        gagal += 1
    print(f"[{tanda}] {nama} {info}")


def panggil(klien, method, path, expect=(200,), **kw):
    r = klien.request(method, path, **kw)
    try:
        body = r.json()
    except Exception:
        body = {"raw": r.text[:300]}
    if r.status_code not in expect:
        print(f"  !! {method} {path} -> {r.status_code} {json.dumps(body, ensure_ascii=False)[:600]}")
    return r, body


try:
    email = f"uji.{uuid.uuid4().hex[:8]}@example.com"
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/auth/register",
        json={
            "nama": "Uji Coba",
            "email": email,
            "no_hp": "081234567890",
            "password": "Uji12345",
            "alamat_lengkap": "Jalan Uji No. 1",
            "kota": "Pekanbaru",
            "kode_pos": "28111",
            "setuju_usia_21": True,
        },
    )
    cek("register", r.status_code == 200, str(b)[:120])

    r, b = panggil(klien_budi, "POST", "/api/auth/login", json={"identitas": email, "password": "Uji12345"})
    cek("login user uji", r.status_code == 200 and b["data"]["role"] == "pembeli", str(b)[:160])

    r, b = panggil(klien_budi, "GET", "/api/alamat")
    cek(
        "alamat awal dari register (kota & kode pos tersimpan)",
        r.status_code == 200
        and len(b["data"]) == 1
        and b["data"][0]["kota"] == "Pekanbaru"
        and b["data"][0]["kode_pos"] == "28111",
        str(b)[:160],
    )

    r, b = panggil(
        klien_budi,
        "POST",
        "/api/alamat",
        json={
            "nama_penerima": "Uji Coba",
            "no_hp": "081234567890",
            "alamat_lengkap": "Jalan Uji No. 2",
            "kota": "Pekanbaru",
            "kode_pos": "28111",
        },
    )
    alamat_id = b.get("data", {}).get("id")
    cek("tambah alamat", r.status_code == 200 and alamat_id is not None)

    r, b = panggil(
        klien_budi,
        "POST",
        "/api/alamat",
        json={
            "nama_penerima": "Uji Coba",
            "no_hp": "081234567890",
            "alamat_lengkap": "Jalan Uji No. 3",
            "kota": "Pekanbaru",
            "kode_pos": "99999",
        },
        expect=(422,),
    )
    cek("kode pos fiktif ditolak", r.status_code == 422, str(r.status_code))
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/alamat",
        json={
            "nama_penerima": "Uji Coba",
            "no_hp": "081234567890",
            "alamat_lengkap": "Jalan Uji No. 4",
            "kota": "Jakarta Selatan",
            "kode_pos": "28111",
        },
        expect=(422,),
    )
    cek("kota dan kode pos tidak cocok ditolak", r.status_code == 422, str(r.status_code))

    # ---------------------------------------------------------- keranjang DB
    tamu = TestClient(app)
    r, b = panggil(tamu, "GET", "/api/wilayah", params={"q": "28111", "limit": 5})
    cek(
        "pencarian wilayah kode pos nyata",
        r.status_code == 200
        and len(b["data"]) == 1
        and b["data"][0]["kota"] == "Kota Pekanbaru"
        and b["data"][0]["kode_pos"] == "28111",
        str(b)[:160],
    )
    r, b = panggil(tamu, "GET", "/api/opsi")
    cek(
        "daftar opsi dari database",
        r.status_code == 200
        and {"Papir Reguler", "Filter Karbon"}.issubset({o["nama"] for o in b["data"]}),
        str(b)[:160],
    )
    r, b = panggil(tamu, "GET", "/api/keranjang", expect=(401,))
    cek("keranjang guest ditolak", r.status_code == 401, str(r.status_code))

    panggil(klien_budi, "DELETE", "/api/keranjang")
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/keranjang/item",
        json={
            "produk_id": 1,
            "varian_id": 1,
            "qty": 2,
            "opsi": [{"produk_id": 2, "qty": 1}],
        },
    )
    item_keranjang = b.get("data", {}).get("item", [])
    cek(
        "tambah item keranjang + opsi",
        r.status_code == 200
        and len(item_keranjang) == 1
        and item_keranjang[0]["qty"] == 2
        and len(item_keranjang[0]["opsi"]) == 1
        and b["data"]["subtotal"] == 102000,
        str(b)[:200],
    )
    item_id = item_keranjang[0]["id"] if item_keranjang else None
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/keranjang/item",
        json={"produk_id": 1, "varian_id": 1, "qty": 1},
    )
    cek(
        "tambah item sama menggabung qty, opsi lama tetap",
        r.status_code == 200
        and b["data"]["item"][0]["qty"] == 3
        and len(b["data"]["item"][0]["opsi"]) == 1,
        str(b)[:160],
    )
    r, b = panggil(klien_budi, "PATCH", f"/api/keranjang/item/{item_id}", json={"qty": 1})
    cek("ubah qty keranjang", r.status_code == 200 and b["data"]["item"][0]["qty"] == 1, str(b)[:120])
    r, b = panggil(klien_budi, "PATCH", f"/api/keranjang/item/{item_id}", json={"qty": 9999}, expect=(409,))
    cek("qty melebihi stok ditolak", r.status_code == 409, str(r.status_code))

    r, b = panggil(
        klien_budi,
        "POST",
        "/api/keranjang/item",
        json={"produk_id": 2, "qty": 1},
    )
    cek("tambah item kedua", r.status_code == 200 and len(b["data"]["item"]) == 2, str(b)[:120])
    item_kedua = next((i["id"] for i in b["data"]["item"] if i["produk_id"] == 2), None)
    r, b = panggil(klien_budi, "DELETE", f"/api/keranjang/item/{item_kedua}")
    cek("hapus item keranjang", r.status_code == 200 and len(b["data"]["item"]) == 1, str(b)[:120])
    r, b = panggil(klien_budi, "DELETE", "/api/keranjang")
    cek("kosongkan keranjang", r.status_code == 200 and b["data"]["item"] == [], str(b)[:120])

    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/ringkasan",
        json={
            "items": [{"produk_id": 1, "varian_id": None, "varian_nama": "50g · Original", "qty": 1}],
            "kurir": "J&T Reguler",
            "kota": "Pekanbaru",
            "kode_pos": "28111",
        },
    )
    cek("fallback varian dari teks", r.status_code == 200 and b["data"]["subtotal"] == 45000, str(b)[:160])
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/ringkasan",
        json={"items": [{"produk_id": 1, "varian_id": None, "qty": 1}], "kurir": "J&T Reguler", "kota": "Pekanbaru", "kode_pos": "28111"},
    )
    cek(
        "varian kosong memakai varian tersedia",
        r.status_code == 200 and b["data"]["subtotal"] == 45000,
        str(b)[:160],
    )
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/ringkasan",
        json={"items": [{"produk_id": 1, "varian_id": 999999, "qty": 1}], "kurir": "J&T Reguler", "kota": "Pekanbaru", "kode_pos": "28111"},
        expect=(422,),
    )
    cek("varian_id tidak dikenal ditolak", r.status_code == 422, str(b)[:120])

    items = [
        {"produk_id": 1, "varian_id": 1, "qty": 1},
        {"produk_id": 2, "varian_id": None, "qty": 2},
        {"produk_id": 3, "varian_id": None, "qty": 1, "opsi": [{"produk_id": 4, "qty": 1}]},
    ]
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/ringkasan",
        json={"items": items, "kurir": "J&T Reguler", "kota": "Pekanbaru", "kode_pos": "28111"},
    )
    # subtotal = 45000 + 24000 + 15000 + opsi 25000 = 109000; ongkir 10000
    cek("ringkasan checkout", r.status_code == 200 and b["data"]["total"] == 119000, str(b)[:200])

    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/pesanan",
        json={
            "items": items,
            "kurir": "J&T Reguler",
            "kode_pos": "28111",
            "alamat": "Jalan Uji No. 2, Pekanbaru 28111",
            "alamat_id": alamat_id,
            "setuju_tnc": True,
        },
    )
    kode = b.get("data", {}).get("kode")
    cek("buat pesanan", r.status_code == 200 and bool(kode) and b["data"]["total"] == 119000, str(b)[:200])
    total_awal = int(b["data"]["total"]) if r.status_code == 200 else 0

    stok_sebelum = db.fetch_value(con, "SELECT stok FROM produkvarianentity WHERE varianid = 1")
    stok_produk_sebelum = db.fetch_value(con, "SELECT stoktersedia FROM produkentity WHERE produkid = 1")
    omset_awal = int(
        db.fetch_value(
            con,
            """
            SELECT COALESCE(SUM(i.hargasatuan * i.jumlah), 0)
            FROM pembayaranentity pb
            JOIN pesananentity p ON p.transaksiid = pb.transaksiid
            LEFT JOIN itempesananentity i ON i.transaksiid = p.transaksiid
            WHERE pb.statuspembayaran = 'Berhasil' AND pb.waktubayar IS NOT NULL
              AND to_char(pb.waktubayar AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')
                  = to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')
            """,
        )
    )
    cek("stok varian cukup sebelum bayar", int(stok_sebelum) >= 1, str(stok_sebelum))

    r, b = panggil(klien_budi, "GET", f"/api/pembayaran/{kode}")
    cek("instruksi pembayaran", r.status_code == 200 and b["data"]["status"] == "Menunggu Pembayaran", str(b)[:160])

    # Webhook Midtrans: signature diverifikasi, lalu stok dipotong (R7/E2E sandbox).
    config.MIDTRANS_SERVER_KEY = "server-key-uji"
    config.MIDTRANS_SIGNATURE_SECRET_KEY = "signature-secret-uji"
    config.MIDTRANS_AKTIF = True
    try:
        gross = f"{total_awal}.00"
        payload_midtrans = {
            "order_id": kode,
            "status_code": "200",
            "gross_amount": gross,
            "transaction_status": "settlement",
            "payment_type": "qris",
            "signature_key": hashlib.sha512(
                (kode + "200" + gross + config.MIDTRANS_SIGNATURE_SECRET_KEY).encode()
            ).hexdigest(),
        }
        payload_salah = {**payload_midtrans, "signature_key": "salah"}
        r, b = panggil(
            klien_budi,
            "POST",
            "/api/pembayaran/midtrans/notifikasi",
            json=payload_salah,
            expect=(403,),
        )
        cek("webhook signature salah ditolak", r.status_code == 403, str(r.status_code))
        r, b = panggil(
            klien_budi,
            "POST",
            "/api/pembayaran/midtrans/notifikasi",
            json={
                "order_id": "TRX-UJI-TIDAK-ADA",
                "status_code": "200",
                "gross_amount": "1.00",
                "transaction_status": "settlement",
                "payment_type": "qris",
            },
            expect=(200,),
        )
        cek("notifikasi order tidak dikenal di-ACK", r.status_code == 200, str(r.status_code))
        r, b = panggil(
            klien_budi,
            "POST",
            "/api/pembayaran/midtrans/notifikasi",
            json=payload_midtrans,
        )
        cek("webhook Midtrans menandai lunas", r.status_code == 200, str(b)[:120])
    finally:
        config.MIDTRANS_SERVER_KEY = ""
        config.MIDTRANS_SIGNATURE_SECRET_KEY = ""
        config.MIDTRANS_AKTIF = False

    r, b = panggil(klien_budi, "POST", f"/api/pembayaran/{kode}/konfirmasi")
    cek("konfirmasi pembayaran", r.status_code == 200, str(b)[:120])

    stok_varian = db.fetch_value(con, "SELECT stok FROM produkvarianentity WHERE varianid = 1")
    stok_produk1 = db.fetch_value(con, "SELECT stoktersedia FROM produkentity WHERE produkid = 1")
    status_bayar = db.fetch_value(con, "SELECT statuspembayaran FROM pembayaranentity WHERE transaksiid = %s", (kode,))
    status_pesanan = db.fetch_value(con, "SELECT statuspesanan FROM pesananentity WHERE transaksiid = %s", (kode,))
    mutasi = db.fetch_rows(con, "SELECT * FROM mutasistokentity WHERE keterangan LIKE %s ORDER BY mutasiid", (f"Pesanan {kode}%",))
    cek("stok varian berkurang 1", int(stok_varian) == int(stok_sebelum) - 1, str(stok_varian))
    cek("stok produk berkurang 1", int(stok_produk1) == int(stok_produk_sebelum) - 1, str(stok_produk1))
    cek("pembayaran Berhasil & pesanan Diproses", status_bayar == "Berhasil" and status_pesanan == "Diproses", f"{status_bayar}/{status_pesanan}")
    cek("mutasi penjualan tercatat (4 baris: 3 item + 1 opsi)", len(mutasi) == 4, str(len(mutasi)))

    r, b = panggil(klien_budi, "GET", "/api/pesanan")
    cek(
        "daftar pesanan",
        r.status_code == 200 and len(b["data"]) == 1 and len(b["data"][0]["item"]) == 4,
        str(len(b.get("data") or [])) + " / item " + str(len(b["data"][0]["item"]) if b.get("data") else 0),
    )
    r, b = panggil(klien_budi, "GET", f"/api/pesanan/{kode}")
    cek("detail pesanan", r.status_code == 200 and b["data"]["status"] == "Diproses", str(b)[:160])

    # Admin menginput resi, lalu pembeli konfirmasi terima.
    db.execute(
        con,
        "UPDATE pesananentity SET nomorresi='UJI-001', tanggalresidiinput=now(), statuspesanan='Dalam Pengiriman' WHERE transaksiid=%s",
        (kode,),
    )
    r, b = panggil(klien_budi, "POST", f"/api/pesanan/{kode}/terima")
    cek("konfirmasi pesanan diterima", r.status_code == 200, str(b)[:120])

    # ---------------- admin ----------------
    r, b = panggil(klien_admin, "POST", "/api/auth/login", json={"identitas": "admin", "password": "Admin123"})
    cek("login admin", r.status_code == 200 and b["data"]["role"] == "admin", str(b)[:120])

    png_kecil = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII="
    )
    r = klien_admin.post(
        "/api/admin/upload/foto", files={"file": ("uji.png", png_kecil, "image/png")}
    )
    foto_uji = r.json().get("data", {}).get("url") if r.status_code == 200 else None
    if isinstance(foto_uji, str) and foto_uji.startswith("/api/uploads/"):
        berkas_uji.append(Path(foto_uji.replace("/api/uploads/", "uploads/")))
    cek(
        "unggah foto produk",
        r.status_code == 200 and isinstance(foto_uji, str) and foto_uji.startswith("/api/uploads/"),
        str(r.status_code),
    )
    if isinstance(foto_uji, str):
        r_foto = klien_admin.get(foto_uji)
        cek(
            "foto tersaji lewat server",
            r_foto.status_code == 200 and r_foto.content[:8] == png_kecil[:8],
            str(r_foto.status_code),
        )
    r, b = panggil(
        klien_admin,
        "POST",
        "/api/admin/upload/foto",
        files={"file": ("uji.txt", b"bukan gambar", "text/plain")},
        expect=(422,),
    )
    cek("berkas non-gambar ditolak", r.status_code == 422, str(r.status_code))

    r, b = panggil(
        klien_admin,
        "POST",
        "/api/admin/produk",
        json={
            "nama": "Produk Uji",
            "kategori": "Papir",
            "ukuran": "10 lembar",
            "harga": 5000,
            "stok": 7,
            "status": "aktif",
            "deskripsi": "uji",
            "foto": foto_uji,
            "berat_gram": 123,
        },
    )
    produk_id = b.get("data", {}).get("id")
    cek(
        "tambah produk + foto + berat",
        r.status_code == 200
        and produk_id is not None
        and b["data"]["foto"] == foto_uji
        and b["data"]["berat_gram"] == 123,
        str(b)[:160],
    )

    r, b = panggil(klien_admin, "PATCH", f"/api/admin/produk/{produk_id}", json={"stok": 9, "status": "nonaktif"})
    cek("ubah produk (stok 9, nonaktif)", r.status_code == 200 and b["data"]["stok"] == 9 and b["data"]["is_aktif"] is False, str(b)[:200])

    r, b = panggil(klien_admin, "POST", "/api/admin/barang-masuk", json={"produk_id": produk_id, "qty": 5, "tanggal": "2026-12-16", "pemasok": "Pemasok Uji"})
    cek("barang masuk", r.status_code == 200 and b["data"]["stok"] == 14, str(b)[:160])

    r, b = panggil(klien_admin, "POST", "/api/admin/barang-keluar", json={"produk_id": produk_id, "qty": 2, "tanggal": "2026-12-16", "alasan": "Uji rusak"})
    cek("barang keluar", r.status_code == 200 and b["data"]["stok"] == 12, str(b)[:160])

    r, b = panggil(klien_admin, "GET", "/api/admin/barang-masuk")
    cek("daftar barang masuk memuat uji", r.status_code == 200 and any(x["pemasok"] == "Pemasok Uji" for x in b["data"]), str(len(b.get("data") or [])))
    r, b = panggil(klien_admin, "GET", "/api/admin/barang-keluar")
    cek("daftar barang keluar memuat uji", r.status_code == 200 and any(x["alasan"] == "Uji rusak" for x in b["data"]), str(len(b.get("data") or [])))

    r, b = panggil(
        klien_admin,
        "POST",
        "/api/admin/paket",
        json={
            "nama": "Paket Uji",
            "deskripsi": "paket uji",
            "harga_paket": 10000,
            "status": "aktif",
            "tampil_beranda": False,
            "item": [{"produk_id": 2, "qty": 2}],
        },
    )
    paket_id = b.get("data", {}).get("id")
    cek("buat paket", r.status_code == 200 and paket_id is not None, str(b)[:200])

    r, b = panggil(klien_admin, "GET", "/api/paket")
    cek("paket uji muncul di publik", r.status_code == 200 and any(p["nama"] == "Paket Uji" for p in b["data"]), str(len(b.get("data") or [])))

    r, b = panggil(klien_admin, "PATCH", f"/api/admin/paket/{paket_id}", json={"nama": "Paket Uji 2", "harga_paket": 11000})
    cek("ubah paket", r.status_code == 200 and b["data"]["nama"] == "Paket Uji 2" and b["data"]["harga_paket"] == 11000, str(b)[:200])

    r, b = panggil(klien_admin, "DELETE", f"/api/admin/paket/{paket_id}")
    cek("hapus paket", r.status_code == 200, str(b)[:120])

    r, b = panggil(klien_admin, "GET", "/api/admin/laporan", params={"jenis": "mutasi", "dari": "2026-12-01", "sampai": "2026-12-31"})
    cek("laporan mutasi", r.status_code == 200 and b["data"]["ringkasan"]["jumlah_baris"] > 0, str(b.get("data", {}).get("ringkasan")))

    r, b = panggil(klien_admin, "GET", "/api/admin/laporan/omset")
    bulan_ini = b.get("data", {}).get("bulan", [])[-1] if b.get("data") else {}
    # Tambahan omset dari transaksi uji = item pesanan (45000 + 2x12000 + 15000
    # = 84000), tanpa opsi & ongkir; relatif terhadap data yang sudah ada.
    cek(
        "laporan omset menghitung transaksi",
        r.status_code == 200 and bulan_ini.get("omset") == omset_awal + 84000,
        str(bulan_ini),
    )

    r = klien_admin.get(
        "/api/admin/laporan/ekspor",
        params={"jenis": "mutasi", "dari": "2026-12-01", "sampai": "2026-12-31"},
    )
    cek(
        "ekspor xlsx mutasi",
        r.status_code == 200
        and "spreadsheetml" in r.headers.get("content-type", "")
        and ".xlsx" in r.headers.get("content-disposition", "")
        and r.content[:2] == b"PK",
        f"{r.status_code} {r.headers.get('content-type', '')}",
    )
    r = klien_admin.get("/api/admin/laporan/ekspor", params={"jenis": "omset"})
    cek("ekspor xlsx omset", r.status_code == 200 and r.content[:2] == b"PK", str(r.status_code))
    r = klien_admin.get(
        "/api/admin/laporan/ekspor",
        params={"jenis": "mutasi", "dari": "2020-01-01", "sampai": "2020-01-02"},
    )
    cek(
        "ekspor tanpa data ditolak",
        r.status_code == 422 and "tidak ditemukan" in r.json().get("message", ""),
        str(r.status_code),
    )

    r, b = panggil(klien_admin, "GET", "/api/admin/dashboard")
    cek("dashboard admin", r.status_code == 200 and "kpi" in b.get("data", {}), str(b)[:120])

    # ---------------- admin kelola pesanan & resi ----------------
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/pesanan",
        json={
            "items": [{"produk_id": 2, "varian_id": None, "qty": 1}],
            "kurir": "JNE Reguler",
            "kode_pos": "28111",
            "alamat": "Jalan Uji No. 2, Pekanbaru 28111",
            "alamat_id": alamat_id,
            "setuju_tnc": True,
        },
    )
    kode_bayar = b.get("data", {}).get("kode")
    r, b = panggil(klien_budi, "POST", f"/api/pembayaran/{kode_bayar}/konfirmasi")
    cek("pesanan kedua dibayar", r.status_code == 200 and bool(kode_bayar), str(b)[:120])

    r, b = panggil(klien_admin, "GET", "/api/admin/pesanan")
    daftar_pesanan = b.get("data", [])
    target = next((p for p in daftar_pesanan if p["kode"] == kode_bayar), {})
    cek(
        "admin melihat daftar pesanan + data pembeli",
        r.status_code == 200
        and target.get("nama_pembeli") == "Uji Coba"
        and target.get("status_pembayaran") == "Berhasil"
        and target.get("status") == "Diproses",
        str(target)[:220],
    )
    r, b = panggil(
        klien_admin,
        "PATCH",
        f"/api/admin/pesanan/{kode_bayar}/resi",
        json={"nomor_resi": "  "},
        expect=(422,),
    )
    cek("resi kosong ditolak", r.status_code == 422 and "wajib diisi" in b.get("message", ""), str(b)[:120])
    r, b = panggil(
        klien_admin,
        "PATCH",
        f"/api/admin/pesanan/{kode_bayar}/resi",
        json={"nomor_resi": "JNE-TEST-01"},
    )
    cek(
        "admin input resi -> Dalam Pengiriman",
        r.status_code == 200
        and b["data"]["status"] == "Dalam Pengiriman"
        and b["data"]["nomor_resi"] == "JNE-TEST-01",
        str(b)[:200],
    )
    r, b = panggil(
        klien_admin,
        "PATCH",
        f"/api/admin/pesanan/{kode_bayar}/resi",
        json={"nomor_resi": "JNE-TEST-02"},
        expect=(409,),
    )
    cek("input resi ulang ditolak", r.status_code == 409, str(b)[:120])
    r, b = panggil(klien_budi, "POST", f"/api/pesanan/{kode_bayar}/terima")
    cek("pembeli konfirmasi setelah resi admin", r.status_code == 200, str(b)[:120])
    r, b = panggil(klien_budi, "GET", f"/api/pesanan/{kode_bayar}")
    cek("pesanan selesai setelah konfirmasi", r.status_code == 200 and b["data"]["status"] == "Selesai", str(b)[:120])

    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/pesanan",
        json={
            "items": [{"produk_id": 2, "varian_id": None, "qty": 1}],
            "kurir": "JNE Reguler",
            "kode_pos": "28111",
            "alamat": "Jalan Uji No. 2, Pekanbaru 28111",
            "alamat_id": alamat_id,
            "setuju_tnc": True,
        },
    )
    kode_batal = b.get("data", {}).get("kode")
    r, b = panggil(klien_admin, "POST", f"/api/admin/pesanan/{kode_batal}/batalkan")
    cek(
        "admin batalkan pesanan belum dibayar",
        r.status_code == 200
        and b["data"]["status"] == "Dibatalkan"
        and b["data"]["status_pembayaran"] == "Kedaluwarsa",
        str(b)[:200],
    )
    r, b = panggil(klien_admin, "GET", "/api/admin/pesanan", params={"status": "Dibatalkan"})
    cek(
        "filter status Dibatalkan",
        r.status_code == 200
        and kode_batal in [p["kode"] for p in b["data"]]
        and all(p["status"] == "Dibatalkan" for p in b["data"]),
        str(b)[:160],
    )
    r, b = panggil(klien_admin, "GET", "/api/admin/pesanan", params={"q": "Uji Coba"})
    cek("pencarian nama pembeli", r.status_code == 200 and len(b["data"]) >= 3, str(len(b.get("data") or [])))

    # ---------------- OTP & reset password ----------------
    klien_lupa = TestClient(app)
    r, b = panggil(klien_lupa, "POST", "/api/auth/otp/request", json={"email": email})
    cek("minta OTP", r.status_code == 200, str(b)[:120])
    r, b = panggil(klien_lupa, "POST", "/api/auth/otp/verify", json={"email": email, "kode": "123456"})
    token = b.get("data", {}).get("reset_token") if r.status_code == 200 else None
    cek("verifikasi OTP", r.status_code == 200 and bool(token), str(b)[:140])
    r, b = panggil(
        klien_lupa,
        "POST",
        "/api/auth/password/reset",
        json={"reset_token": token, "password_baru": "Baru12345", "konfirmasi": "Baru12345"},
    )
    cek("reset password", r.status_code == 200, str(b)[:140])

    # Sesi lama sudah dinonaktifkan; login dengan password lama gagal, password baru berhasil.
    klien_lagi = TestClient(app)
    r, b = panggil(klien_lagi, "POST", "/api/auth/login", json={"identitas": email, "password": "Uji12345"}, expect=(401,))
    cek("login password lama ditolak", r.status_code == 401, str(b)[:120])
    r, b = panggil(klien_lagi, "POST", "/api/auth/login", json={"identitas": email, "password": "Baru12345"})
    cek("login password baru", r.status_code == 200, str(b)[:120])

    # Uji validasi ringan
    r, b = panggil(klien_budi, "GET", "/api/admin/dashboard", expect=(401, 403))
    cek("pembeli ditolak di endpoint admin", r.status_code in (401, 403), str(r.status_code))
finally:
    for berkas in berkas_uji:
        try:
            berkas.unlink(missing_ok=True)
        except OSError:
            pass
    con.rollback()
    con.close()
    app.dependency_overrides.clear()

print()
print("SELESAI. Jumlah gagal:", gagal)
sys.exit(1 if gagal else 0)
