"""Akses database memakai pg8000 (driver PostgreSQL murni-Python)."""

from __future__ import annotations

import ssl
from typing import Any, Iterator, Sequence

import pg8000

from . import config


def buka_koneksi():
    if config.DB_SSL_VERIFY:
        ssl_context = ssl.create_default_context()
    else:
        ssl_context = ssl._create_unverified_context()
    return pg8000.connect(
        **config.bagian_database(),
        ssl_context=ssl_context,
        timeout=20,
    )


def get_db() -> Iterator[Any]:
    """Dependency FastAPI: satu koneksi per request, commit/rollback otomatis."""
    con = buka_koneksi()
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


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
