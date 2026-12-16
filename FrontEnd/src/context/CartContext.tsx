import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { OpsiKeranjang, OpsiProduk, Produk, Varian } from "@/types/models";

/** Kunci lama (localStorage) — hanya dipakai untuk migrasi sekali ke server. */
const KUNCI_KERANJANG_LAMA = "tisman-bako.keranjang";

export interface ItemKeranjangLokal {
  id?: number;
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
  opsi: OpsiKeranjang[];
}

interface ItemKeranjangServer extends Omit<ItemKeranjangLokal, "kunci" | "id" | "opsi"> {
  id: number;
  opsi: OpsiKeranjang[];
}

interface KeranjangServer {
  item: ItemKeranjangServer[];
  subtotal: number;
  total_item: number;
}

interface CartApi {
  item: ItemKeranjangLokal[];
  /** Total kuantitas — dipakai badge header. */
  jumlah: number;
  subtotal: number;
  memuat: boolean;
  tambah: (produk: Produk, varian?: Varian | null, qty?: number, opsi?: OpsiProduk[]) => Promise<void>;
  ubahQty: (kunci: string, qty: number) => Promise<void>;
  hapus: (kunci: string) => Promise<void>;
  kosongkan: () => Promise<void>;
  muatUlang: () => Promise<void>;
}

const CartContext = createContext<CartApi | null>(null);

function dariServer(data: KeranjangServer): ItemKeranjangLokal[] {
  return (data.item ?? []).map((i) => ({
    ...i,
    kunci: `server-${i.id}`,
    opsi: i.opsi ?? [],
  }));
}

function bacaKeranjangLama(): ItemKeranjangLokal[] {
  try {
    const mentah = localStorage.getItem(KUNCI_KERANJANG_LAMA);
    if (!mentah) return [];
    const data = JSON.parse(mentah) as ItemKeranjangLokal[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.role === "pembeli" ? user.user_id : null;
  const [item, setItem] = useState<ItemKeranjangLokal[]>([]);
  const [memuat, setMemuat] = useState(false);

  const perbarui = useCallback((data: KeranjangServer) => {
    setItem(dariServer(data));
  }, []);

  const muatUlang = useCallback(async () => {
    const hasil = await api.get<KeranjangServer>("/keranjang");
    perbarui(hasil.data);
  }, [perbarui]);

  useEffect(() => {
    let aktif = true;
    if (!userId) {
      setItem([]);
      setMemuat(false);
      return;
    }
    setMemuat(true);
    void (async () => {
      try {
        // Sekali saja: pindahkan keranjang localStorage versi lama ke database.
        const lama = bacaKeranjangLama();
        if (lama.length > 0) {
          localStorage.removeItem(KUNCI_KERANJANG_LAMA);
          for (const li of lama) {
            try {
              await api.post<KeranjangServer>("/keranjang/item", {
                produk_id: li.produk_id,
                varian_id: li.varian_id ?? null,
                varian_nama: li.varian ?? null,
                qty: li.qty,
                opsi: (li.opsi ?? []).map((o) => ({ produk_id: o.produk_id, qty: o.qty })),
              });
            } catch {
              // Item lama yang produknya sudah tidak tersedia dilewati.
            }
          }
        }
        const hasil = await api.get<KeranjangServer>("/keranjang");
        if (aktif) perbarui(hasil.data);
      } catch {
        if (aktif) setItem([]);
      } finally {
        if (aktif) setMemuat(false);
      }
    })();
    return () => {
      aktif = false;
    };
  }, [userId, perbarui]);

  const tambah = useCallback(
    async (produk: Produk, varian: Varian | null = null, qty = 1, opsi: OpsiProduk[] = []) => {
      const hasil = await api.post<KeranjangServer>("/keranjang/item", {
        produk_id: produk.id,
        varian_id: varian?.id ?? null,
        varian_nama: varian ? `${varian.berat} · ${varian.rasa}` : null,
        qty,
        opsi: opsi.map((o) => ({ produk_id: o.produk_id, qty: 1 })),
      });
      perbarui(hasil.data);
    },
    [perbarui],
  );

  const ubahQty = useCallback(
    async (kunci: string, qty: number) => {
      const target = item.find((i) => i.kunci === kunci);
      if (!target?.id) return;
      const hasil = await api.patch<KeranjangServer>(`/keranjang/item/${target.id}`, { qty });
      perbarui(hasil.data);
    },
    [item, perbarui],
  );

  const hapus = useCallback(
    async (kunci: string) => {
      const target = item.find((i) => i.kunci === kunci);
      if (!target?.id) return;
      const hasil = await api.hapus<KeranjangServer>(`/keranjang/item/${target.id}`);
      perbarui(hasil.data);
    },
    [item, perbarui],
  );

  const kosongkan = useCallback(async () => {
    setItem([]);
    try {
      const hasil = await api.hapus<KeranjangServer>("/keranjang");
      perbarui(hasil.data);
    } catch {
      /* keranjang sudah dikosongkan backend saat pesanan dibuat */
    }
  }, [perbarui]);

  const nilai = useMemo<CartApi>(() => {
    const jumlah = item.reduce((n, i) => n + i.qty, 0);
    const subtotal = item.reduce(
      (n, i) => n + i.harga * i.qty + i.opsi.reduce((m, o) => m + o.harga * o.qty, 0),
      0,
    );
    return { item, jumlah, subtotal, memuat, tambah, ubahQty, hapus, kosongkan, muatUlang };
  }, [item, memuat, tambah, ubahQty, hapus, kosongkan, muatUlang]);

  return <CartContext.Provider value={nilai}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus dipakai di dalam CartProvider");
  return ctx;
}
