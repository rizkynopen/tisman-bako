import { useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { Produk, Varian } from "@/types/models";

/**
 * Satu jalur "tambah ke keranjang":
 * guest → diarahkan ke login, admin → ditolak (R22), pembeli → masuk keranjang.
 */
export function useTambahKeranjang(): (produk: Produk, varian?: Varian | null) => boolean {
  const { user } = useAuth();
  const { tambah } = useCart();
  const { tampilkan } = useToast();
  const navigate = useNavigate();

  return (produk: Produk, varian: Varian | null = null) => {
    if (!user) {
      tampilkan("Silakan masuk sebagai Pembeli untuk berbelanja.", "info");
      navigate("/masuk");
      return false;
    }
    if (user.role !== "pembeli") {
      tampilkan("Akun administrator tidak dapat berbelanja.", "galat");
      return false;
    }
    tambah(produk, varian, 1);
    tampilkan(`${produk.nama} masuk keranjang.`);
    return true;
  };
}
