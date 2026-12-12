import { useState } from "react";
import { ModalBuatPaket } from "@/components/admin/Modals";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Paket, Produk } from "@/types/models";

export default function PaketPage() {
  const { tampilkan } = useToast();
  const [modal, setModal] = useState(false);
  const [paketEdit, setPaketEdit] = useState<Paket | null>(null);

  const paket = useAsync(() => api.get<Paket[]>("/admin/paket").then((h) => h.data), []);
  const produk = useAsync(() => api.get<Produk[]>("/admin/produk").then((h) => h.data), []);

  const hapus = async (item: Paket) => {
    try {
      await api.hapus<null>(`/admin/paket/${item.id}`);
      tampilkan("Paket dihapus.");
      paket.reload();
    } catch (error: unknown) {
      tampilkan(error instanceof Error ? error.message : "Gagal menghapus paket.", "galat");
    }
  };

  if (paket.loading) return <PageSkeleton jumlah={4} />;
  if (paket.error || !paket.data) {
    return <ErrorState pesan={paket.error ?? "Data paket tidak tersedia."} onRetry={paket.reload} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-[640px]">
          <h1 className="font-display text-[26px] font-extrabold tracking-tight">Paket / Bundling</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Susun paket dari produk apa saja: tembakau, papir, filter, alat, atau kombinasi bebas. Isi dan harga
            ditentukan administrator.
          </p>
        </div>
        <Button
          onClick={() => {
            setPaketEdit(null);
            setModal(true);
          }}
        >
          + Buat Paket
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[980px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
              <th className="px-4 py-3 font-semibold">Foto</th>
              <th className="px-4 py-3 font-semibold">Paket</th>
              <th className="px-4 py-3 font-semibold">Harga Normal</th>
              <th className="px-4 py-3 font-semibold">Harga Paket</th>
              <th className="px-4 py-3 font-semibold">Hemat</th>
              <th className="px-4 py-3 font-semibold">Stok</th>
              <th className="px-4 py-3 font-semibold">Beranda</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {paket.data.map((item) => (
              <tr key={item.id} className="border-b border-border-soft last:border-b-0">
                <td className="px-4 py-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-surface-2 p-1">
                    <ProductImage src={item.foto} alt="" />
                  </span>
                </td>
                <td className="max-w-[280px] px-4 py-3">
                  <span className="block text-[13px] font-semibold text-text">{item.nama}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                    {item.item.map((i) => `${i.nama}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", ")}
                  </span>
                </td>
                <td className="px-4 py-3 text-[12px] text-text">{rupiah(item.harga_normal)}</td>
                <td className="px-4 py-3 text-[12px] text-text">{rupiah(item.harga_paket)}</td>
                <td className="px-4 py-3 text-[12px] text-text">{rupiah(item.harga_normal - item.harga_paket)}</td>
                <td className="px-4 py-3 text-[12px] tabular-nums text-text">{item.stok}</td>
                <td className="px-4 py-3 text-[12px] text-muted">{item.tampil_beranda ? "Ya" : "-"}</td>
                <td className="px-4 py-3">
                  <Badge status={item.stok <= 0 ? "habis" : item.stok <= 5 ? "menipis" : "tersedia"} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-3 text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        setPaketEdit(item);
                        setModal(true);
                      }}
                      className="text-accent hover:text-accent-soft"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => hapus(item)}
                      className="text-danger hover:opacity-80"
                    >
                      Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal ? (
        <ModalBuatPaket
          key={paketEdit?.id ?? "baru"}
          buka={modal}
          daftarProduk={produk.data ?? []}
          paket={paketEdit}
          onTutup={() => setModal(false)}
          onSelesai={paket.reload}
        />
      ) : null}
    </div>
  );
}
