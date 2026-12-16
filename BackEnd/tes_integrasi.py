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
from datetime import datetime, timezone

os.environ.setdefault("OTP_DEV_CODE", "123456")

from fastapi.testclient import TestClient

import app.db as db
from app.main import app

con = db.buka_koneksi()


def _get_db():
    yield con


app.dependency_overrides[db.get_db] = _get_db

klien_budi = TestClient(app)
klien_admin = TestClient(app)

gagal = 0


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
            "setuju_usia_21": True,
        },
    )
    cek("register", r.status_code == 200, str(b)[:120])

    r, b = panggil(klien_budi, "POST", "/api/auth/login", json={"identitas": email, "password": "Uji12345"})
    cek("login user uji", r.status_code == 200 and b["data"]["role"] == "pembeli", str(b)[:160])

    r, b = panggil(klien_budi, "GET", "/api/alamat")
    cek("alamat awal dari register", r.status_code == 200 and len(b["data"]) == 1, str(b)[:160])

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
        "/api/checkout/ringkasan",
        json={
            "items": [{"produk_id": 1, "varian_id": None, "varian_nama": "50g · Original", "qty": 1}],
            "kurir": "J&T Reguler",
            "kode_pos": "28111",
        },
    )
    cek("fallback varian dari teks", r.status_code == 200 and b["data"]["subtotal"] == 45000, str(b)[:160])
    r, b = panggil(
        klien_budi,
        "POST",
        "/api/checkout/ringkasan",
        json={"items": [{"produk_id": 1, "varian_id": None, "qty": 1}], "kurir": "J&T Reguler", "kode_pos": "28111"},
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
        json={"items": [{"produk_id": 1, "varian_id": 999999, "qty": 1}], "kurir": "J&T Reguler", "kode_pos": "28111"},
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
        json={"items": items, "kurir": "J&T Reguler", "kode_pos": "28111"},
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

    r, b = panggil(
        klien_admin,
        "POST",
        "/api/admin/produk",
        json={"nama": "Produk Uji", "kategori": "Papir", "ukuran": "10 lembar", "harga": 5000, "stok": 7, "status": "aktif", "deskripsi": "uji"},
    )
    produk_id = b.get("data", {}).get("id")
    cek("tambah produk", r.status_code == 200 and produk_id is not None, str(b)[:160])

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
    cek("filter status Dibatalkan", r.status_code == 200 and [p["kode"] for p in b["data"]] == [kode_batal], str(b)[:160])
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
    con.rollback()
    con.close()
    app.dependency_overrides.clear()

print()
print("SELESAI. Jumlah gagal:", gagal)
sys.exit(1 if gagal else 0)
