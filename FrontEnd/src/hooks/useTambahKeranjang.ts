import { useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { OpsiProduk, Produk, Varian } from "@/types/models";

/**
 * Satu jalur "tambah ke keranjang":
 * guest → diarahkan ke login, admin → ditolak (R22), pembeli → masuk keranjang.
 */
export function useTambahKeranjang(): (
  produk: Produk,
  varian?: Varian | null,
  opsi?: OpsiProduk[],
) => Promise<boolean> {
  const { user } = useAuth();
  const { tambah } = useCart();
  const { tampilkan } = useToast();
  const navigate = useNavigate();

  return async (produk: Produk, varian: Varian | null = null, opsi: OpsiProduk[] = []) => {
    if (!user) {
      tampilkan("Silakan masuk sebagai Pembeli untuk berbelanja.", "info");
      navigate("/masuk");
      return false;
    }
    if (user.role !== "pembeli") {
      tampilkan("Akun administrator tidak dapat berbelanja.", "galat");
      return false;
    }
    try {
      await tambah(produk, varian, 1, opsi);
      tampilkan(`${produk.nama} masuk keranjang.`);
      return true;
    } catch (err: unknown) {
      tampilkan(err instanceof Error ? err.message : "Gagal menambah ke keranjang.", "galat");
      return false;
    }
  };
}
