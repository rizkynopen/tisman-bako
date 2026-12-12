import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface CartApi {
  jumlah: number;
  tambah: () => void;
  kosongkan: () => void;
}

const CartContext = createContext<CartApi | null>(null);

/**
 * Badge keranjang sementara. Saat backend siap, angka ini diambil dari
 * GET /api/keranjang (bukan hitungan lokal) — lihat checklist §7 Pembagian-Kerja.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [jumlah, setJumlah] = useState(0);

  const tambah = useCallback(() => setJumlah((n) => n + 1), []);
  const kosongkan = useCallback(() => setJumlah(0), []);

  const nilai = useMemo<CartApi>(() => ({ jumlah, tambah, kosongkan }), [jumlah, tambah, kosongkan]);

  return <CartContext.Provider value={nilai}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus dipakai di dalam CartProvider");
  return ctx;
}
