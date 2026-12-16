"""Sinkronisasi stok produk paket dari stok komponennya."""

from __future__ import annotations

from .cache import cache_clear
from .db import execute


def sinkron_stok_paket(con) -> None:
    """stok paket = MIN(FLOOR(stok komponen / jumlah komponen))."""
    execute(
        con,
        """
        UPDATE produkentity p
        SET stoktersedia = COALESCE((
            SELECT MIN(pr.stoktersedia / pi.jumlah)
            FROM paketentity pk
            JOIN paketitementity pi ON pi.paketid = pk.paketid
            JOIN produkentity pr ON pr.produkid = pi.produkid
            WHERE pk.produkid = p.produkid
        ), 0)
        WHERE p.kategori = 'Paket'
        """,
    )
    # Data publik (beranda/katalog/paket) bergantung pada stok; buang cache-nya.
    cache_clear()
