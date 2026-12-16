"""Akses database memakai pg8000 (driver PostgreSQL murni-Python)."""

from __future__ import annotations

import queue
import ssl
import time
from pathlib import Path
from typing import Any, Iterator, Sequence

import pg8000

from . import config
from .tls import konteks_tls

_CA_SUPABASE = Path(__file__).resolve().parent / "data" / "prod-ca-2021.crt"


def buka_koneksi():
    if config.DB_SSL_VERIFY:
        ssl_context = konteks_tls(_CA_SUPABASE)
    else:
        ssl_context = ssl._create_unverified_context()
    return pg8000.connect(
        **config.bagian_database(),
        ssl_context=ssl_context,
        timeout=20,
    )


_pool: queue.LifoQueue = queue.LifoQueue(maxsize=max(1, config.DB_POOL_SIZE))


def _pinjam_koneksi():
    try:
        con, terakhir_dipakai = _pool.get_nowait()
    except queue.Empty:
        return buka_koneksi()
    if time.monotonic() - terakhir_dipakai > config.DB_IDLE_CHECK_SECONDS:
        try:
            cur = con.cursor()
            cur.execute("SELECT 1")
            cur.fetchone()
        except Exception:
            try:
                con.close()
            except Exception:
                pass
            return buka_koneksi()
    return con


def _kembalikan_koneksi(con) -> None:
    try:
        _pool.put_nowait((con, time.monotonic()))
    except queue.Full:
        try:
            con.close()
        except Exception:
            pass


def panaskan_pool() -> None:
    """Buka satu koneksi di awal supaya request pertama tidak menunggu handshake."""
    try:
        _kembalikan_koneksi(buka_koneksi())
    except Exception:
        pass


def get_db() -> Iterator[Any]:
    """Dependency FastAPI: pinjam koneksi dari pool, commit/rollback, kembalikan."""
    con = _pinjam_koneksi()
    boleh_dikembalikan = False
    try:
        yield con
        con.commit()
        boleh_dikembalikan = True
    except Exception:
        try:
            con.rollback()
            boleh_dikembalikan = True
        except Exception:
            boleh_dikembalikan = False
        raise
    finally:
        if boleh_dikembalikan:
            _kembalikan_koneksi(con)
        else:
            try:
                con.close()
            except Exception:
                pass


def fetch_rows(con, sql: str, params: Sequence[Any] | None = None) -> list[dict[str, Any]]:
    cur = con.cursor()
    cur.execute(sql, tuple(params or ()))
    if cur.description is None:
        return []
    kolom = [d[0] for d in cur.description]
    return [dict(zip(kolom, baris)) for baris in cur.fetchall()]


def fetch_one(con, sql: str, params: Sequence[Any] | None = None) -> dict[str, Any] | None:
    rows = fetch_rows(con, sql, params)
    return rows[0] if rows else None


def fetch_value(con, sql: str, params: Sequence[Any] | None = None):
    cur = con.cursor()
    cur.execute(sql, tuple(params or ()))
    baris = cur.fetchone()
    return baris[0] if baris else None


def execute(con, sql: str, params: Sequence[Any] | None = None):
    cur = con.cursor()
    cur.execute(sql, tuple(params or ()))
    return cur
