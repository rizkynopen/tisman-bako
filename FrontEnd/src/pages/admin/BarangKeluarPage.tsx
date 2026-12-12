import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { tanggalPendek } from "@/lib/format";
import type { BarangKeluar, Produk } from "@/types/models";

export default function BarangKeluarPage() {
  const { tampilkan } = useToast();
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [produkFilter, setProdukFilter] = useState("");

  const [modal, setModal] = useState(false);
  const [produkId, setProdukId] = useState("");
  const [jumlah, setJumlah] = useState("1");
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const keluar = useAsync(() => api.get<BarangKeluar[]>("/admin/barang-keluar").then((h) => h.data), []);
  const daftarProduk = useAsync(() => api.get<Produk[]>("/admin/produk").then((h) => h.data), []);

  const produkTersedia = daftarProduk.data ?? [];

  const bukaModal = () => {
    setProdukId(String(produkTersedia[0]?.id ?? ""));
    setJumlah("1");
    setTanggal(new Date().toISOString().slice(0, 10));
    setAlasan("");
    setGalat(null);
    setModal(true);
  };

  const simpan = async () => {
    setGalat(null);
    setMengirim(true);
    try {
      await api.post<Produk>("/admin/barang-keluar", {
        produk_id: Number(produkId),
        qty: Number(jumlah),
        tanggal,
        alasan: alasan.trim(),
      });
      tampilkan("Pencatatan barang keluar disimpan.");
      setModal(false);
      keluar.reload();
      daftarProduk.reload();
    } catch (error: unknown) {
      setGalat(
        error instanceof Error
          ? error.message
          : "Jumlah pengeluaran melebihi stok yang tersedia atau alasan belum diisi",
      );
    } finally {
      setMengirim(false);
    }
  };

  if (keluar.loading) return <PageSkeleton jumlah={3} />;
  if (keluar.error || !keluar.data) {
    return <ErrorState pesan={keluar.error ?? "Data barang keluar tidak tersedia."} onRetry={keluar.reload} />;
  }

  const daftar = keluar.data.filter((baris) => {
    const cocokProduk = !produkFilter || baris.produk === produkFilter;
    const cocokDari = !dari || baris.tanggal >= dari;
    const cocokSampai = !sampai || baris.tanggal <= sampai;
    return cocokProduk && cocokDari && cocokSampai;
  });

  const totalUnit = daftar.reduce((n, b) => n + b.jumlah, 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-[640px]">
          <h1 className="font-display text-[26px] font-extrabold tracking-tight">Barang Keluar Non-Penjualan</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Catat pengurangan stok di luar penjualan: rusak, kedaluwarsa, sampel, atau kebutuhan internal.
          </p>
        </div>
        <Button onClick={bukaModal}>+ Tambah Pencatatan</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface px-5 py-4">
          <p className="text-[12px] text-muted">Jumlah pencatatan</p>
          <p className="mt-2 font-display text-[26px] font-extrabold leading-none text-text">{daftar.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface px-5 py-4">
          <p className="text-[12px] text-muted">Total unit keluar</p>
          <p className="mt-2 font-display text-[26px] font-extrabold leading-none text-text">
            {totalUnit}
            <span className="ml-1 text-[13px] font-medium text-muted">unit</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="dari-tanggal" className="text-[12px] font-semibold text-text">
            Dari tanggal
          </label>
          <input
            id="dari-tanggal"
            type="date"
            value={dari}
            onChange={(e) => setDari(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="sampai-tanggal" className="text-[12px] font-semibold text-text">
            Sampai tanggal
          </label>
          <input
            id="sampai-tanggal"
            type="date"
            value={sampai}
            onChange={(e) => setSampai(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="produk-keluar" className="text-[12px] font-semibold text-text">
            Produk
          </label>
          <select
            id="produk-keluar"
            value={produkFilter}
            onChange={(e) => setProdukFilter(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          >
            <option value="">Semua produk</option>
            {produkTersedia.map((p) => (
              <option key={p.id} value={p.nama}>
                {p.nama}
              </option>
            ))}
          </select>
        </div>
        <Button variant="secondary" className="h-11" onClick={() => keluar.reload()}>
          Terapkan
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
              <th className="px-4 py-3 font-semibold">Tanggal</th>
              <th className="px-4 py-3 font-semibold">Produk</th>
              <th className="px-4 py-3 font-semibold">Jumlah Keluar</th>
              <th className="px-4 py-3 font-semibold">Alasan</th>
              <th className="px-4 py-3 font-semibold">Administrator</th>
            </tr>
          </thead>
          <tbody>
            {daftar.map((baris) => (
              <tr key={baris.id} className="border-b border-border-soft last:border-b-0">
                <td className="px-4 py-3 text-[12px] text-text">{tanggalPendek(baris.tanggal)}</td>
                <td className="px-4 py-3 text-[12px] text-text">{baris.produk}</td>
                <td className="px-4 py-3 text-[12px] tabular-nums text-text">{baris.jumlah}</td>
                <td className="px-4 py-3 text-[12px] text-text">{baris.alasan}</td>
                <td className="px-4 py-3 text-[12px] text-muted">{baris.administrator}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        buka={modal}
        judul="Barang keluar non-penjualan"
        onTutup={() => setModal(false)}
        aksi={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>
              Batal
            </Button>
            <Button onClick={simpan} disabled={mengirim}>
              {mengirim ? "Menyimpan…" : "Simpan Barang Keluar"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="produk-keluar-modal" className="text-[13px] font-semibold text-text">
              Produk
            </label>
            <select
              id="produk-keluar-modal"
              value={produkId}
              onChange={(e) => setProdukId(e.target.value)}
              className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
            >
              {produkTersedia.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </div>

          <Input label="Jumlah keluar" inputMode="numeric" value={jumlah} onChange={(e) => setJumlah(e.target.value)} />
          <Input label="Tanggal" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          <Input label="Alasan" wajib value={alasan} onChange={(e) => setAlasan(e.target.value)} />

          {galat ? (
            <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
              {galat}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
