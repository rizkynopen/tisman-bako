import { useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

/**
 * Satu jalur untuk "tambah ke keranjang":
 * guest → diarahkan ke login, admin → ditolak (R22), pembeli → badge bertambah.
 */
export function useTambahKeranjang(): (nama: string) => boolean {
  const { user } = useAuth();
  const { tambah } = useCart();
  const { tampilkan } = useToast();
  const navigate = useNavigate();

  return (nama: string) => {
    if (!user) {
      tampilkan("Silakan masuk sebagai Pembeli untuk berbelanja.", "info");
      navigate("/masuk");
      return false;
    }
    if (user.role !== "pembeli") {
      tampilkan("Akun administrator tidak dapat berbelanja.", "galat");
      return false;
    }
    tambah();
    tampilkan(`${nama} masuk keranjang.`);
    return true;
  };
}
