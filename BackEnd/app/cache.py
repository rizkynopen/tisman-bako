"""Cache in-memory singkat untuk endpoint publik (mengurangi query berulang)."""

from __future__ import annotations

import threading
import time

from . import config

_data: dict[str, tuple[float, object]] = {}
_kunci = threading.Lock()


def cache_get(kunci: str):
    with _kunci:
        item = _data.get(kunci)
        if item is None:
            return None
        kedaluwarsa, nilai = item
        if kedaluwarsa <= time.monotonic():
            _data.pop(kunci, None)
            return None
        return nilai


def cache_set(kunci: str, nilai: object, ttl: float | None = None) -> None:
    umur = config.PUBLIC_CACHE_TTL if ttl is None else ttl
    if umur <= 0:
        return
    with _kunci:
        _data[kunci] = (time.monotonic() + umur, nilai)


def cache_clear() -> None:
    with _kunci:
        _data.clear()
