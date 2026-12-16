"""Konteks TLS untuk koneksi keluar (database, SMTP).

Konteks bawaan Python bergantung pada CA sistem. Image container kadang tidak
menyertakannya, jadi bundle certifi ditambahkan ke trust store.
"""

from __future__ import annotations

import ssl

import certifi


def konteks_tls() -> ssl.SSLContext:
    konteks = ssl.create_default_context()
    try:
        konteks.load_verify_locations(cafile=certifi.where())
    except OSError:
        # Tetap pakai CA sistem bila bundle certifi tidak tersedia.
        pass
    return konteks
