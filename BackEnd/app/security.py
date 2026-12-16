"""Sesi login (cookie + tabel SessionEntity), token reset, dan guard role."""

from __future__ import annotations

import base64
import hashlib
import hmac
import time
import uuid

from fastapi import Depends, Request

from . import config
from .db import execute, fetch_one, get_db
from .errors import ApiError


def buat_sesi(con, user_id: int) -> str:
    cur = execute(
        con,
        "INSERT INTO sessionentity (userid) VALUES (%s) RETURNING sessionid",
        (user_id,),
    )
    return str(cur.fetchone()[0])


def _baca_sesi(request: Request, con) -> dict | None:
    sid = request.cookies.get(config.COOKIE_NAME)
    if not sid:
        return None
    try:
        uuid.UUID(str(sid))
    except ValueError:
        return None
    user = fetch_one(
        con,
        """
        SELECT u.userid AS id, u.namalengkap AS nama, u.email, u.nomorhp AS no_hp,
               u.role, u.username,
               (s.waktukedaluwarsa60menit > now() + interval '50 minutes') AS segar
        FROM sessionentity s
        JOIN userentity u ON u.userid = s.userid
        WHERE s.sessionid = %s::uuid
          AND s.statusaktif = true
          AND s.waktukedaluwarsa60menit > now()
        """,
        (str(sid),),
    )
    if not user:
        return None
    # Sesi idle 60 menit. Perpanjang hanya bila sisa waktunya sudah < 50 menit,
    # agar tidak menambah satu query tulis di setiap request.
    if not user["segar"]:
        execute(
            con,
            """
            UPDATE sessionentity
            SET waktukedaluwarsa60menit = now() + interval '60 minutes'
            WHERE sessionid = %s::uuid
            """,
            (str(sid),),
        )
    return user


def current_user(request: Request, con=Depends(get_db)) -> dict:
    user = _baca_sesi(request, con)
    if not user:
        raise ApiError(401, "Silakan masuk terlebih dahulu.")
    return user


def current_pembeli(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "Pembeli":
        raise ApiError(403, "Akun administrator tidak dapat berbelanja.")
    return user


def current_admin(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "Administrator":
        raise ApiError(403, "Halaman ini khusus Administrator.")
    return user


def _tanda(payload: bytes) -> str:
    return hmac.new(config.SECRET_KEY.encode("utf-8"), payload, hashlib.sha256).hexdigest()[:40]


def buat_reset_token(user_id: int) -> str:
    payload = f"{user_id}.{int(time.time()) + 10 * 60}".encode("utf-8")
    b64 = base64.urlsafe_b64encode(payload).decode("ascii").rstrip("=")
    return f"{b64}.{_tanda(payload)}"


def baca_reset_token(token: str) -> int:
    try:
        b64, sig = token.rsplit(".", 1)
        payload = base64.urlsafe_b64decode(b64 + "=" * (-len(b64) % 4))
        if not hmac.compare_digest(_tanda(payload), sig):
            raise ValueError
        user_id, exp = payload.decode("utf-8").split(".")
        if int(exp) < time.time():
            raise ValueError
        return int(user_id)
    except Exception as exc:  # noqa: BLE001
        raise ApiError(400, "Sesi pemulihan tidak valid atau sudah kedaluwarsa.") from exc
