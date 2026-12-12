import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { useTambahKeranjang } from "@/hooks/useTambahKeranjang";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Paket } from "@/types/models";

export function PaketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const tambahKeKeranjang = useTambahKeranjang();
  const [qty, setQty] = useState(1);

  const { data, loading, error, reload } = useAsync(async () => {
    const utama = await api.get<Paket>(`/paket/${id ?? ""}`);
    const semua = await api.get<Paket[]>("/paket");
    return {
      paket: utama.data,
      terkait: semua.data.filter((p) => p.id !== utama.data.id).slice(0, 4),
    };
  }, [id]);

  useEffect(() => setQty(1), [id]);

  if (loading) {
    return (
      <div className="container-page py-12">
        <PageSkeleton jumlah={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-12">
        <ErrorState pesan={error ?? "Paket tidak ditemukan."} onRetry={reload} />
      </div>
    );
  }

  const { paket, terkait } = data;
  const habis = paket.stok <= 0;

  return (
    <section className="container-page py-10">
      <Link
        to="/katalog"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
      >
        <span aria-hidden="true">‹</span> Kembali ke katalog
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div className="relative flex aspect-square items-center justify-center rounded-[24px] border border-border bg-surface-2 p-12">
          <ProductImage src={paket.foto} alt={`Ilustrasi ${paket.nama}`} prioritas />
          <span className="absolute bottom-3 right-4 text-[10.5px] text-muted/75">
            Foto paket akan ditempatkan di sini (rasio 1:1)
          </span>
        </div>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Badge status={habis ? "habis" : paket.stok <= 5 ? "menipis" : "tersedia"} className="w-fit" />
            <h1 className="font-display text-[36px] font-extrabold leading-tight tracking-[-0.8px]">
              {paket.nama}
            </h1>
            <p className="font-display text-[32px] font-extrabold text-accent">{rupiah(paket.harga_paket)}</p>
          </div>

          <div className="rounded-xl bg-surface-2 p-4">
            <h2 className="font-display text-[15px] font-bold">Isi paket</h2>
            <ul className="mt-2 flex flex-col gap-1 text-[14px] text-muted">
              {paket.item.map((isi) => (
                <li key={isi.nama} className="flex items-start gap-2">
                  <span aria-hidden="true">•</span>
                  <span>
                    {isi.nama}
                    {isi.qty > 1 ? ` ×${isi.qty}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[14px] leading-relaxed text-muted">
            {paket.deskripsi || "Tembakau, papir, dan filter dalam satu paket."}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <QtyStepper nilai={qty} max={Math.max(1, paket.stok)} onChange={setQty} />
            <Button
              className="h-12 min-w-[150px] flex-1"
              disabled={habis}
              onClick={() =>
                tambahKeKeranjang({
                  id: paket.produk_id,
                  nama: paket.nama,
                  kategori: "Paket",
                  deskripsi: paket.deskripsi,
                  ukuran: "1 set",
                  harga: paket.harga_paket,
                  stok: paket.stok,
                  status_stok: habis ? "habis" : paket.stok <= 5 ? "menipis" : "tersedia",
                  foto: paket.foto,
                  varian: [],
                })
              }
            >
              + Keranjang
            </Button>
          </div>

          {habis ? <p className="text-[12px] text-danger">Stok paket habis — belum bisa dibeli.</p> : null}
        </div>
      </div>

      {terkait.length > 0 ? (
        <div className="mt-14">
          <h2 className="font-display text-[26px] font-extrabold tracking-[-0.4px]">Produk Terkait</h2>
          <div className="mt-4 grid gap-[18px] sm:grid-cols-2 lg:grid-cols-4">
            {terkait.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex h-[120px] items-center justify-center rounded-xl bg-surface-2">
                  <img src={item.foto} alt="" width={96} height={96} className="h-24 w-auto" />
                </div>
                <p className="font-display text-[15px] font-bold">{item.nama}</p>
                <p className="text-[12.5px] text-muted">
                  1 set · Sisa {item.stok}
                </p>
                <p className="font-display text-[17px] font-extrabold text-accent">{rupiah(item.harga_paket)}</p>
                <LinkButton to={`/paket/${item.id}`} variant="outline" ukuran="sm" className="mt-1">
                  Lihat Detail
                </LinkButton>
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
