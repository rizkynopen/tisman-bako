"""Endpoint autentikasi, OTP, dan reset password."""

from __future__ import annotations

import hashlib
import hmac
import logging
import re
import secrets

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel

from .. import config
from ..email import kirim_email_otp
from ..db import execute, fetch_one, fetch_value, get_db
from ..errors import ApiError, ok
from ..mappers import user_json
from ..security import (
    baca_reset_token,
    buat_reset_token,
    buat_sesi,
    current_user,
)
from ..wilayah import validasi as validasi_wilayah

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger("tisman.auth")

POLA_EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
POLA_HP = re.compile(r"^(\+62|0)8\d{8,11}$")
POLA_KODE_POS = re.compile(r"^\d{5}$")


class LoginIn(BaseModel):
    identitas: str = ""
    password: str = ""


class RegisterIn(BaseModel):
    nama: str = ""
    email: str = ""
    no_hp: str = ""
    password: str = ""
    alamat_lengkap: str = ""
    kota: str = ""
    kode_pos: str = ""
    setuju_usia_21: bool = False


class OtpRequestIn(BaseModel):
    email: str = ""


class OtpVerifyIn(BaseModel):
    email: str = ""
    kode: str = ""


class PasswordResetIn(BaseModel):
    reset_token: str = ""
    password_baru: str = ""
    konfirmasi: str = ""


def _hash_otp(kode: str) -> str:
    return hashlib.sha256(kode.encode("utf-8")).hexdigest()


def _user_ringkas(r: dict) -> dict:
    return {
        "id": int(r["id"]),
        "nama": r["nama"],
        "email": r["email"],
        "no_hp": r.get("no_hp"),
        "role": r["role"],
    }


@router.post("/login")
def login(payload: LoginIn, response: Response, con=Depends(get_db)):
    identitas = (payload.identitas or "").strip().lower()
    password = payload.password or ""
    if not identitas or not password:
        raise ApiError(401, "Email/Username atau Password tidak sesuai")

    r = fetch_one(
        con,
        """
        SELECT u.userid AS id, u.namalengkap AS nama, u.email, u.nomorhp AS no_hp,
               u.role, u.username,
               (u.passwordhash = crypt(%s, u.passwordhash)) AS cocok
        FROM userentity u
        WHERE lower(u.email) = lower(%s)
           OR lower(coalesce(u.username, '')) = lower(%s)
        LIMIT 1
        """,
        (password, identitas, identitas),
    )
    if not r or not r["cocok"]:
        raise ApiError(401, "Email/Username atau Password tidak sesuai")

    sid = buat_sesi(con, int(r["id"]))
    response.set_cookie(
        key=config.COOKIE_NAME,
        value=sid,
        max_age=config.SESSION_MINUTES * 60,
        httponly=True,
        samesite="lax",
        secure=config.COOKIE_SECURE,
        path="/",
    )
    return ok(user_json(con, r))


@router.get("/me")
def me(user: dict = Depends(current_user), con=Depends(get_db)):
    return ok(user_json(con, _user_ringkas(user)))


@router.post("/logout")
def logout(request: Request, response: Response, con=Depends(get_db)):
    sid = request.cookies.get(config.COOKIE_NAME)
    if sid:
        try:
            execute(
                con,
                "UPDATE sessionentity SET statusaktif = false WHERE sessionid = %s::uuid",
                (str(sid),),
            )
        except Exception:  # noqa: BLE001 - cookie tidak valid cukup dihapus saja
            pass
    response.delete_cookie(config.COOKIE_NAME, path="/")
    return ok(None, message="Berhasil keluar.")


@router.post("/register")
def register(payload: RegisterIn, con=Depends(get_db)):
    nama = (payload.nama or "").strip()
    email = (payload.email or "").strip().lower()
    no_hp = (payload.no_hp or "").strip()
    password = payload.password or ""
    alamat = (payload.alamat_lengkap or "").strip()
    kota = (payload.kota or "").strip()
    kode_pos = (payload.kode_pos or "").strip()

    if payload.setuju_usia_21 is not True:
        raise ApiError(422, "Anda harus berusia 21 tahun ke atas untuk mendaftar.")
    if not nama or not email or not no_hp or not password or not alamat or not kota or not kode_pos:
        raise ApiError(422, "Data tidak lengkap atau email sudah terdaftar.")
    if not POLA_EMAIL.match(email):
        raise ApiError(422, "Format email tidak valid")
    if len(password) < 8:
        raise ApiError(422, "Password minimal 8 karakter")
    if not POLA_HP.match(no_hp):
        raise ApiError(422, "Nomor HP tidak valid")
    if not POLA_KODE_POS.match(kode_pos):
        raise ApiError(422, "Kode pos tidak valid.")
    if validasi_wilayah(kota, kode_pos) is None:
        raise ApiError(422, "Kota dan kode pos tidak sesuai dengan data wilayah Indonesia.")
    if fetch_value(con, "SELECT 1 FROM userentity WHERE lower(email) = lower(%s)", (email,)):
        raise ApiError(409, "Data tidak lengkap atau email sudah terdaftar.")

    try:
        cur = execute(
            con,
            """
            INSERT INTO userentity
              (namalengkap, email, nomorhp, passwordhash, usiaterverifikasi21plus, role, username)
            VALUES (%s, %s, %s, crypt(%s, gen_salt('bf', 10)), true, 'Pembeli', NULL)
            RETURNING userid
            """,
            (nama, email, no_hp, password),
        )
        user_id = int(cur.fetchone()[0])
        execute(
            con,
            """
            INSERT INTO alamatentity
              (userid, labelalamat, alamatlengkap, kotakabupaten, kodepos, isutama,
               namapenerima, nomorhppenerima)
            VALUES (%s, NULL, %s, %s, %s, true, %s, %s)
            """,
            (user_id, alamat, kota, kode_pos, nama, no_hp),
        )
        execute(
            con,
            """
            INSERT INTO riwayatpasswordentity (userid, passwordhash)
            SELECT userid, passwordhash FROM userentity WHERE userid = %s
            """,
            (user_id,),
        )
    except Exception as exc:  # noqa: BLE001
        if "duplicate key" in str(exc).lower():
            raise ApiError(409, "Data tidak lengkap atau email sudah terdaftar.") from exc
        raise
    return ok(None, message="Akun berhasil dibuat. Silakan masuk.")


@router.post("/otp/request")
def otp_request(payload: OtpRequestIn, con=Depends(get_db)):
    email = (payload.email or "").strip().lower()
    user = fetch_one(
        con,
        "SELECT userid, namalengkap FROM userentity WHERE lower(email) = lower(%s)",
        (email,),
    )
    if not user:
        raise ApiError(404, "Email belum terdaftar.")

    kode = config.OTP_DEV_CODE or f"{secrets.randbelow(1_000_000):06d}"
    execute(
        con,
        "UPDATE otpentity SET sudahdigunakan = true WHERE userid = %s AND sudahdigunakan = false",
        (int(user["userid"]),),
    )
    execute(
        con,
        "INSERT INTO otpentity (userid, kodeotp) VALUES (%s, %s)",
        (int(user["userid"]), _hash_otp(kode)),
    )
    if config.EMAIL_AKTIF:
        try:
            kirim_email_otp(email, str(user["namalengkap"] or ""), kode)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Gagal mengirim email OTP ke %s", email)
            raise ApiError(502, "Gagal mengirim email OTP. Coba lagi beberapa saat lagi.") from exc
    else:
        logger.info("OTP untuk %s: %s", email, kode)
    return ok(None, message="Kode OTP telah dikirim ke email Anda.")


@router.post("/otp/verify")
def otp_verify(payload: OtpVerifyIn, con=Depends(get_db)):
    email = (payload.email or "").strip().lower()
    kode = (payload.kode or "").strip()
    user = fetch_one(con, "SELECT userid FROM userentity WHERE lower(email) = lower(%s)", (email,))
    if not user:
        raise ApiError(400, "Kode OTP salah atau telah kadaluarsa")

    otp = fetch_one(
        con,
        """
        SELECT otpid, kodeotp
        FROM otpentity
        WHERE userid = %s AND sudahdigunakan = false
          AND waktukadaluwarsa3menit > now()
        ORDER BY waktudibuat DESC, otpid DESC
        LIMIT 1
        """,
        (int(user["userid"]),),
    )
    if not otp or not hmac.compare_digest(otp["kodeotp"], _hash_otp(kode)):
        raise ApiError(400, "Kode OTP salah atau telah kadaluarsa")

    execute(con, "UPDATE otpentity SET sudahdigunakan = true WHERE otpid = %s", (int(otp["otpid"]),))
    return ok({"reset_token": buat_reset_token(int(user["userid"]))})


@router.post("/password/reset")
def password_reset(payload: PasswordResetIn, con=Depends(get_db)):
    password_baru = payload.password_baru or ""
    konfirmasi = payload.konfirmasi or ""
    user_id = baca_reset_token(payload.reset_token or "")

    if password_baru != konfirmasi:
        raise ApiError(422, "Konfirmasi password tidak sama.")
    if len(password_baru) < 8:
        raise ApiError(422, "Password minimal 8 karakter")

    ada = fetch_value(
        con,
        """
        SELECT EXISTS (
          SELECT 1 FROM (
            SELECT passwordhash FROM userentity WHERE userid = %s
            UNION ALL
            SELECT passwordhash FROM riwayatpasswordentity WHERE userid = %s
          ) x
          WHERE x.passwordhash = crypt(%s, x.passwordhash)
        )
        """,
        (user_id, user_id, password_baru),
    )
    if ada:
        raise ApiError(422, "Password baru wajib berbeda dengan password sebelumnya.")

    execute(
        con,
        "UPDATE userentity SET passwordhash = crypt(%s, gen_salt('bf', 10)) WHERE userid = %s",
        (password_baru, user_id),
    )
    execute(
        con,
        """
        INSERT INTO riwayatpasswordentity (userid, passwordhash)
        SELECT userid, passwordhash FROM userentity WHERE userid = %s
        """,
        (user_id,),
    )
    execute(con, "UPDATE sessionentity SET statusaktif = false WHERE userid = %s", (user_id,))
    return ok(None, message="Password berhasil diperbarui. Silakan masuk.")
