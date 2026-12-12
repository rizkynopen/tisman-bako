import { Link, useNavigate } from "react-router-dom";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { cn } from "@/lib/cn";
import { rupiah } from "@/lib/format";
import type { KategoriRingkas, Produk } from "@/types/models";

export function ProductCard({ produk }: { produk: Produk }) {
  const { user } = useAuth();
  const { tambah } = useCart();
  const { tampilkan } = useToast();
  const navigate = useNavigate();
  const habis = produk.stok <= 0;

  const tambahKeranjang = () => {
    if (habis) return;
    if (!user) {
      tampilkan("Silakan masuk sebagai Pembeli untuk berbelanja.", "info");
      navigate("/masuk");
      return;
    }
    if (user.role !== "pembeli") {
      tampilkan("Akun administrator tidak dapat berbelanja.", "galat");
      return;
    }
    tambah();
    tampilkan(`${produk.nama} masuk keranjang.`);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-[border-color,transform] duration-[200ms] ease-out hover:-translate-y-0.5 hover:border-accent/40">
      <Link to={`/produk/${produk.id}`} className="relative block overflow-hidden bg-surface-2">
        <ProductImage
          src={produk.foto}
          alt={`Foto ${produk.nama}`}
          className="transition-transform duration-[320ms] ease-out group-hover:scale-[1.03]"
        />
        <Badge status={produk.status_stok} className="absolute left-3 top-3 backdrop-blur" />
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="eyebrow text-muted">{produk.kategori}</p>
        <h3 className="font-display text-base font-bold leading-snug">
          <Link to={`/produk/${produk.id}`} className="hover:text-accent">
            {produk.nama}
          </Link>
        </h3>
        <p className="font-display text-xl font-extrabold text-accent">{rupiah(produk.harga)}</p>

        <div className="mt-auto flex gap-2">
          <Link
            to={`/produk/${produk.id}`}
            className="flex h-11 flex-1 items-center justify-center rounded-full border border-border px-4 text-sm font-semibold text-text transition-colors duration-[120ms] hover:border-accent/60 hover:bg-surface-2"
          >
            Detail
          </Link>
          <Button
            onClick={tambahKeranjang}
            disabled={habis}
            aria-disabled={habis}
            aria-label={habis ? `${produk.nama} stok habis` : `Tambahkan ${produk.nama} ke keranjang`}
            className="px-4"
          >
            + Keranjang
          </Button>
        </div>
        {habis ? <p className="text-xs text-danger">Stok habis — belum bisa dibeli.</p> : null}
      </div>
    </article>
  );
}

export function CategoryCard({ kategori }: { kategori: KategoriRingkas }) {
  return (
    <Link
      to={`/katalog?kategori=${encodeURIComponent(kategori.nama)}`}
      className={cn(
        "group flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5",
        "transition-[border-color,transform] duration-[200ms] ease-out hover:-translate-y-0.5 hover:border-accent/40",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-11 place-items-center rounded-full bg-accent/10 font-display text-base font-extrabold text-accent"
      >
        {kategori.nama.slice(0, 1)}
      </span>
      <span className="font-display text-base font-bold text-text">{kategori.nama}</span>
      <span className="text-xs text-muted">{kategori.jumlah} produk</span>
    </Link>
  );
}
