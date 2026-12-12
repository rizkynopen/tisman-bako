import { Link } from "react-router-dom";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useTambahKeranjang } from "@/hooks/useTambahKeranjang";
import { cn } from "@/lib/cn";
import { rupiah } from "@/lib/format";
import { FOTO_KATEGORI } from "@/lib/konstanta";
import type { KategoriRingkas, Produk } from "@/types/models";

export function ProductCard({ produk, className }: { produk: Produk; className?: string }) {
  const tambahKeKeranjang = useTambahKeranjang();
  const habis = produk.stok <= 0;

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors duration-[200ms] hover:border-accent/40",
        className,
      )}
    >
      <Link
        to={`/produk/${produk.id}`}
        className="relative block aspect-[4/3] overflow-hidden bg-surface-2 p-5"
        aria-label={`Lihat detail ${produk.nama}`}
      >
        <ProductImage
          src={produk.foto}
          alt={`Ilustrasi ${produk.nama}`}
          className="transition-transform duration-[320ms] ease-out group-hover:scale-[1.04]"
        />
        <Badge status={produk.status_stok} className="absolute left-3 top-3" />
        <span className="absolute bottom-2 right-3 text-[9px] text-muted/50">Foto produk</span>
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <p className="eyebrow text-[10px] text-muted">{produk.kategori}</p>
        <h3 className="font-display text-[15px] font-bold leading-snug">
          <Link to={`/produk/${produk.id}`} className="hover:text-accent">
            {produk.nama}
          </Link>
        </h3>
        <p className="text-[11px] text-muted">
          {produk.ukuran} · Sisa {produk.stok}
        </p>
        <p className="mt-1 font-display text-lg font-extrabold text-accent">{rupiah(produk.harga)}</p>

        <div className="mt-auto flex gap-2 pt-2.5">
          <Link
            to={`/produk/${produk.id}`}
            className="flex h-9 flex-1 items-center justify-center rounded-full border border-border text-[12px] font-semibold text-text transition-colors duration-[120ms] hover:border-accent/50 hover:bg-surface-2"
          >
            Lihat Detail
          </Link>
          <Button
            ukuran="sm"
            onClick={() => tambahKeKeranjang(produk.nama)}
            disabled={habis}
            aria-disabled={habis}
            aria-label={habis ? `${produk.nama} stok habis` : `Tambahkan ${produk.nama} ke keranjang`}
            className="flex-1 px-2"
          >
            {habis ? "Habis" : "+ Tambah"}
          </Button>
        </div>
      </div>
    </article>
  );
}

export function CategoryCard({ kategori }: { kategori: KategoriRingkas }) {
  return (
    <Link
      to={`/katalog?kategori=${encodeURIComponent(kategori.nama)}`}
      className={cn(
        "group flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3",
        "transition-colors duration-[200ms] hover:border-accent/40",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
      )}
    >
      <span className="flex aspect-[1.25] items-center justify-center rounded-xl bg-surface-2 p-3">
        <img
          src={FOTO_KATEGORI[kategori.nama]}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          className="size-14 transition-transform duration-[320ms] group-hover:scale-105"
        />
      </span>
      <span className="font-display text-[13px] font-bold text-text">{kategori.nama}</span>
      <span className="-mt-1.5 text-[11px] text-muted">{kategori.jumlah} produk</span>
    </Link>
  );
}
