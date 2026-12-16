import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Produk, Varian } from "@/types/models";

const KUNCI_KERANJANG = "tisman-bako.keranjang";

export interface ItemKeranjangLokal {
  kunci: string;
  produk_id: number;
  varian_id: number | null;
  nama: string;
  ukuran: string;
  varian: string | null;
  harga: number;
  qty: number;
  stok: number;
  foto: string;
}

interface CartApi {
  item: ItemKeranjangLokal[];
  /** Total kuantitas — dipakai badge header. */
  jumlah: number;
  subtotal: number;
  tambah: (produk: Produk, varian?: Varian | null, qty?: number) => void;
  ubahQty: (kunci: string, qty: number) => void;
  hapus: (kunci: string) => void;
  kosongkan: () => void;
}

const CartContext = createContext<CartApi | null>(null);

function bacaKeranjang(): ItemKeranjangLokal[] {
  try {
    const mentah = localStorage.getItem(KUNCI_KERANJANG);
    return mentah ? (JSON.parse(mentah) as ItemKeranjangLokal[]) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ItemKeranjangLokal[]>(bacaKeranjang);

  useEffect(() => {
    localStorage.setItem(KUNCI_KERANJANG, JSON.stringify(item));
  }, [item]);

  const tambah = useCallback((produk: Produk, varian?: Varian | null, qty = 1) => {
    const kunci = `${produk.id}-${varian?.id ?? 0}`;
    const harga = varian?.harga ?? produk.harga;
    const stok = varian?.stok ?? produk.stok;

    setItem((daftar) => {
      const ada = daftar.find((i) => i.kunci === kunci);
      if (ada) {
        // R14/D8: batas hanya stok, ditahan tanpa error.
        return daftar.map((i) =>
          i.kunci === kunci ? { ...i, qty: Math.min(stok, i.qty + qty) } : i,
        );
      }
      return [
        ...daftar,
        {
          kunci,
          produk_id: produk.id,
          varian_id: varian?.id ?? null,
          nama: produk.nama,
          ukuran: produk.ukuran,
          varian: varian ? `${varian.berat} · ${varian.rasa}` : null,
          harga,
          qty: Math.min(stok, Math.max(1, qty)),
          stok,
          foto: produk.foto,
        },
      ];
    });
  }, []);

  const ubahQty = useCallback((kunci: string, qty: number) => {
    setItem((daftar) =>
      daftar.map((i) => (i.kunci === kunci ? { ...i, qty: Math.min(i.stok, Math.max(1, qty)) } : i)),
    );
  }, []);

  const hapus = useCallback((kunci: string) => {
    setItem((daftar) => daftar.filter((i) => i.kunci !== kunci));
  }, []);

  const kosongkan = useCallback(() => setItem([]), []);

  const nilai = useMemo<CartApi>(() => {
    const jumlah = item.reduce((n, i) => n + i.qty, 0);
    const subtotal = item.reduce((n, i) => n + i.harga * i.qty, 0);
    return { item, jumlah, subtotal, tambah, ubahQty, hapus, kosongkan };
  }, [item, tambah, ubahQty, hapus, kosongkan]);

  return <CartContext.Provider value={nilai}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus dipakai di dalam CartProvider");
  return ctx;
}
