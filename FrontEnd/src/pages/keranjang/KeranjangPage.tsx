import { Link, useNavigate } from "react-router-dom";
import { ProductImage } from "@/components/product/ProductImage";
import { Button } from "@/components/ui/Button";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { useToast } from "@/components/ui/Toast";
import { useCart } from "@/context/CartContext";
import { rupiah } from "@/lib/format";

function BarisKeranjang() {
  const { item, ubahQty, hapus } = useCart();
  const { tampilkan } = useToast();
  return (
    <>
      {item.map((i) => (
        <div
          key={i.kunci}
          className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface px-3 py-3.5 sm:flex-nowrap"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-surface-2 p-1.5">
            <ProductImage src={i.foto} alt="" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[14px] font-bold text-text">
              {i.nama}
              {i.varian ? ` · ${i.varian}` : ""}
            </p>
            <p className="mt-0.5 text-[12px] text-muted">{rupiah(i.harga)}</p>
            {(i.opsi ?? []).map((o) => (
              <p key={o.produk_id} className="mt-0.5 text-[11px] text-muted">
                + {o.nama} ×{o.qty} · {rupiah(o.harga * o.qty)}
              </p>
            ))}
          </div>

          <QtyStepper
            nilai={i.qty}
            max={i.stok}
            onChange={(qty) => {
              void ubahQty(i.kunci, qty).catch((err: unknown) =>
                tampilkan(err instanceof Error ? err.message : "Gagal mengubah jumlah.", "galat"),
              );
            }}
            label={`Jumlah ${i.nama}`}
          />

          <button
            type="button"
            onClick={() => {
              void hapus(i.kunci).catch((err: unknown) =>
                tampilkan(err instanceof Error ? err.message : "Gagal menghapus item.", "galat"),
              );
            }}
            className="rounded-lg px-2 py-1 text-[13px] font-medium text-accent transition-colors duration-[120ms] hover:text-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Hapus
          </button>
        </div>
      ))}
    </>
  );
}

export function KeranjangPage() {
  const { item, subtotal, memuat } = useCart();
  const navigate = useNavigate();

  if (memuat) {
    return (
      <section className="container-page py-10">
        <p className="text-[13px] text-muted">Memuat keranjang…</p>
      </section>
    );
  }

  if (item.length === 0) {
    return (
      <section className="container-page py-6">
        <Link
          to="/katalog"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
        >
          <span aria-hidden="true">‹</span> Mulai belanja
        </Link>

        <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-8 text-accent"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M4 5h2l2.4 9.6A2 2 0 0 0 10.3 16h7.4a2 2 0 0 0 2-1.6L21 8H7" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="10.5" cy="19.5" r="1.3" />
            <circle cx="18" cy="19.5" r="1.3" />
          </svg>
          <h1 className="mt-5 font-display text-[17px] font-bold">Keranjang belanja Anda masih kosong.</h1>
          <p className="mt-2 text-[14px] text-muted">Pilih produk dari katalog untuk memulai.</p>
          <Button className="mt-6" onClick={() => navigate("/katalog")}>
            Kembali Belanja
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="container-page py-6">
      <Link
        to="/katalog"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
      >
        <span aria-hidden="true">‹</span> Lanjut belanja
      </Link>

      <h1 className="mt-4 font-display text-[32px] font-extrabold tracking-tight">Keranjang</h1>

      <div className="mt-5 grid gap-9 lg:grid-cols-[7fr_5fr] lg:items-start">
        <div className="flex flex-col gap-4">
          <BarisKeranjang />
        </div>

        <aside className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-[17px] font-bold">Ringkasan</h2>
          <div className="mt-4 flex items-center justify-between border-t border-border-soft pt-4 text-[13px]">
            <span className="text-muted">Subtotal</span>
            <span className="font-semibold text-text">{rupiah(subtotal)}</span>
          </div>
          <Link
            to="/checkout"
            className="mt-5 flex h-11 w-full items-center justify-center rounded-full bg-accent text-[14px] font-semibold text-bg transition-colors duration-[120ms] hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            Lanjut ke Checkout
          </Link>
        </aside>
      </div>
    </section>
  );
}
