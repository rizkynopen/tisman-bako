import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ModalBarangMasuk, ModalProduk } from "@/components/admin/Modals";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { rupiah, tanggalPendek } from "@/lib/format";
import {
  KATEGORI,
  type BarangMasuk,
  type Kategori,
  type Produk,
  type StatusStok,
} from "@/types/models";

const OPSI_STOK: { nilai: StatusStok | ""; label: string }[] = [
  { nilai: "", label: "Semua stok" },
  { nilai: "tersedia", label: "Tersedia" },
  { nilai: "menipis", label: "Stok Menipis" },
  { nilai: "habis", label: "Stok Habis" },
];

export default function InventarisPage() {
  const { tampilkan } = useToast();
  const navigate = useNavigate();
  const [cari, setCari] = useState("");
  const [kategori, setKategori] = useState<Kategori | "">("");
  const [status, setStatus] = useState<StatusStok | "">("");

  const [modalProduk, setModalProduk] = useState(false);
  const [produkEdit, setProdukEdit] = useState<Produk | null>(null);
  const [modalMasuk, setModalMasuk] = useState(false);
  const [produkMasukId, setProdukMasukId] = useState<number | undefined>(undefined);
  const [hapusTarget, setHapusTarget] = useState<Produk | null>(null);

  const produk = useAsync(() => api.get<Produk[]>("/admin/produk").then((h) => h.data), []);
  const barangMasuk = useAsync(() => api.get<BarangMasuk[]>("/admin/barang-masuk").then((h) => h.data), []);

  const daftar = useMemo(() => {
    const sumber = produk.data ?? [];
    const kata = cari.trim().toLowerCase();
    return sumber.filter((p) => {
      const cocokKata = !kata || p.nama.toLowerCase().includes(kata);
      const cocokKategori = !kategori || p.kategori === kategori;
      const cocokStatus = !status || p.status_stok === status;
      return cocokKata && cocokKategori && cocokStatus;
    });
  }, [produk.data, cari, kategori, status]);

  const hapus = async () => {
    if (!hapusTarget) return;
    try {
      await api.hapus<null>(`/admin/produk/${hapusTarget.id}`);
      tampilkan("Produk dihapus.");
      setHapusTarget(null);
      produk.reload();
    } catch (error: unknown) {
      tampilkan(error instanceof Error ? error.message : "Gagal menghapus produk.", "galat");
    }
  };

  const segarkan = () => {
    produk.reload();
    barangMasuk.reload();
  };

  if (produk.loading) return <PageSkeleton jumlah={6} />;
  if (produk.error || !produk.data) {
    return <ErrorState pesan={produk.error ?? "Data produk tidak tersedia."} onRetry={produk.reload} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-extrabold tracking-tight">Inventaris Produk</h1>
          <p className="mt-1 text-[13px] text-muted">Kelola produk, stok, dan barang masuk.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setProdukMasukId(undefined);
              setModalMasuk(true);
            }}
          >
            Barang Masuk
          </Button>
          <Button
            onClick={() => {
              setProdukEdit(null);
              setModalProduk(true);
            }}
          >
            + Tambah Produk
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="cari-inventaris" className="sr-only">
            Cari produk
          </label>
          <input
            id="cari-inventaris"
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari produk"
            className="h-10 w-full rounded-full border border-border bg-field px-4 text-[13px] text-text placeholder:text-muted/50 focus-visible:border-accent/60 focus-visible:outline-none"
          />
        </div>
        <label htmlFor="saring-kategori" className="sr-only">
          Saring kategori
        </label>
        <select
          id="saring-kategori"
          value={kategori}
          onChange={(e) => setKategori(e.target.value as Kategori | "")}
          className="h-10 rounded-xl border border-border bg-surface px-3 text-[13px] text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <option value="">Semua kategori</option>
          {KATEGORI.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <label htmlFor="saring-stok" className="sr-only">
          Saring stok
        </label>
        <select
          id="saring-stok"
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusStok | "")}
          className="h-10 rounded-xl border border-border bg-surface px-3 text-[13px] text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {OPSI_STOK.map((o) => (
            <option key={o.nilai} value={o.nilai}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
              <th className="px-4 py-3 font-semibold">Produk</th>
              <th className="px-4 py-3 font-semibold">Nama</th>
              <th className="px-4 py-3 font-semibold">Kategori</th>
              <th className="px-4 py-3 font-semibold">Harga</th>
              <th className="px-4 py-3 font-semibold">Stok</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {daftar.map((item) => (
              <tr key={item.id} className="border-b border-border-soft last:border-b-0">
                <td className="px-4 py-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-surface-2 p-1">
                    <ProductImage src={item.foto} alt="" />
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <span className="block text-[13px] font-semibold text-text">{item.nama}</span>
                  <span className="block text-[11px] text-muted">{item.ukuran}</span>
                </td>
                <td className="px-4 py-2.5 text-[12px] text-muted">{item.kategori}</td>
                <td className="px-4 py-2.5 text-[12px] text-text">{rupiah(item.harga)}</td>
                <td className="px-4 py-2.5 text-[12px] tabular-nums text-text">{item.stok}</td>
                <td className="px-4 py-2.5">
                  <Badge status={item.status_stok} />
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
                    <button
                      type="button"
                      onClick={() => navigate(`/produk/${item.id}`)}
                      className="text-accent hover:text-accent-soft"
                    >
                      Detail
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProdukEdit(item);
                        setModalProduk(true);
                      }}
                      className="text-accent hover:text-accent-soft"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProdukMasukId(item.id);
                        setModalMasuk(true);
                      }}
                      className="text-accent hover:text-accent-soft"
                    >
                      Restock
                    </button>
                    <button
                      type="button"
                      onClick={() => setHapusTarget(item)}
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

      <section>
        <h2 className="font-display text-[20px] font-extrabold tracking-tight">Histori barang masuk</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Produk</th>
                <th className="px-4 py-3 font-semibold">Jumlah</th>
                <th className="px-4 py-3 font-semibold">Pemasok</th>
              </tr>
            </thead>
            <tbody>
              {(barangMasuk.data ?? []).map((baris) => (
                <tr key={baris.id} className="border-b border-border-soft last:border-b-0">
                  <td className="px-4 py-3 text-[12px] text-text">{tanggalPendek(baris.tanggal)}</td>
                  <td className="px-4 py-3 text-[12px] text-text">{baris.produk}</td>
                  <td className="px-4 py-3 text-[12px] tabular-nums text-text">{baris.jumlah}</td>
                  <td className="px-4 py-3 text-[12px] text-muted">{baris.pemasok}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {modalProduk ? (
        <ModalProduk
          key={produkEdit?.id ?? "baru"}
          buka={modalProduk}
          produk={produkEdit}
          onTutup={() => setModalProduk(false)}
          onSelesai={segarkan}
        />
      ) : null}

      {modalMasuk ? (
        <ModalBarangMasuk
          key={produkMasukId ?? "pilih"}
          buka={modalMasuk}
          daftarProduk={produk.data}
          produkIdAwal={produkMasukId}
          onTutup={() => setModalMasuk(false)}
          onSelesai={segarkan}
        />
      ) : null}
      {hapusTarget ? (
        <Modal
          buka
          judul="Hapus produk?"
          onTutup={() => setHapusTarget(null)}
          aksi={
            <>
              <Button variant="secondary" onClick={() => setHapusTarget(null)}>
                Batal
              </Button>
              <Button variant="danger" onClick={hapus}>
                Hapus
              </Button>
            </>
          }
        >
          {hapusTarget.nama} akan dihapus dari inventaris dan katalog.
        </Modal>
      ) : null}
    </div>
  );
}
