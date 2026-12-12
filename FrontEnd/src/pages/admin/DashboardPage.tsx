import { Link } from "react-router-dom";
import { DemoBadge } from "@/components/ui/Badge";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { rupiah, tanggalPendek } from "@/lib/format";
import type { DashboardAdmin, StatusStok } from "@/types/models";

function KpiKartu({ label, nilai, satuan }: { label: string; nilai: number; satuan?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-4">
      <p className="text-[12px] text-muted">{label}</p>
      <p className="mt-2 font-display text-[26px] font-extrabold leading-none text-text">
        {nilai}
        {satuan ? <span className="ml-1 text-[13px] font-medium text-muted">{satuan}</span> : null}
      </p>
    </div>
  );
}

function LabelStatus({ status, stok }: { status: StatusStok; stok: number }) {
  const teks = status === "habis" ? "Stok Habis" : "Stok Menipis";
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-3 py-1 text-[10px] font-bold",
        status === "habis" ? "bg-danger/20 text-danger" : "bg-warn/20 text-warn",
      )}
    >
      {teks} · {stok}
    </span>
  );
}

export function DashboardPage() {
  const { data, loading, error, reload } = useAsync(
    () => api.get<DashboardAdmin>("/admin/dashboard").then((hasil) => hasil.data),
    [],
  );

  if (loading) return <PageSkeleton jumlah={4} />;
  if (error || !data) return <ErrorState pesan={error ?? "Data dashboard tidak tersedia."} onRetry={reload} />;

  const { kpi, penjualan, stok_kategori, stok_kritis, pesanan_terbaru, aktivitas } = data;
  const maksKategori = Math.max(1, ...stok_kategori.map((s) => s.jumlah));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[26px] font-extrabold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-[13px] text-muted">Ringkasan inventaris dan pesanan (data demo).</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiKartu label="Total Produk" nilai={kpi.total_produk} />
        <KpiKartu label="Total Stok" nilai={kpi.total_stok} satuan="unit" />
        <KpiKartu label="Stok Menipis" nilai={kpi.stok_menipis} />
        <KpiKartu label="Produk Habis" nilai={kpi.produk_habis} />
        <KpiKartu label="Total Pesanan" nilai={kpi.total_pesanan} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[15px] font-bold">Penjualan 7 hari</h2>
            <DemoBadge />
          </div>
          <div className="mt-5 flex h-[190px] items-end gap-3">
            {penjualan.map((titik) => (
              <div key={titik.hari} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <div
                  className="w-full rounded-t-md bg-accent/85"
                  style={{ height: `${titik.nilai}%` }}
                  aria-hidden="true"
                />
                <span className="text-[11px] text-muted">{titik.hari}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-[15px] font-bold">Stok per kategori</h2>
          <ul className="mt-5 flex flex-col gap-4">
            {stok_kategori.map((kategori) => (
              <li key={kategori.nama} className="flex items-center gap-3">
                <span className="w-[70px] shrink-0 text-[12px] text-muted">{kategori.nama}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <span
                    className="block h-full rounded-full bg-accent"
                    style={{ width: `${Math.round((kategori.jumlah / maksKategori) * 100)}%` }}
                  />
                </span>
                <span className="w-8 shrink-0 text-right text-[12px] font-semibold text-text">
                  {kategori.jumlah}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-[15px] font-bold">Stok menipis dan habis</h2>
          <ul className="mt-3 flex flex-col">
            {stok_kritis.map((produk) => (
              <li
                key={produk.id}
                className="flex items-center justify-between gap-3 border-b border-border-soft py-3 last:border-b-0"
              >
                <span className="text-[13px] text-text">{produk.nama}</span>
                <LabelStatus status={produk.status} stok={produk.stok} />
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-[15px] font-bold">Pesanan terbaru</h2>
          <ul className="mt-3 flex flex-col">
            {pesanan_terbaru.map((pesanan) => (
              <li
                key={pesanan.kode}
                className="flex items-center justify-between gap-3 border-b border-border-soft py-3 last:border-b-0"
              >
                <Link to={`/admin/pesanan`} className="text-[13px] font-semibold text-text hover:text-accent">
                  {pesanan.kode}
                </Link>
                <span className="text-[12px] text-muted">
                  {rupiah(pesanan.total)} · {pesanan.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="font-display text-[15px] font-bold">Aktivitas terbaru</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
                <th className="py-2 font-semibold">Tanggal</th>
                <th className="py-2 font-semibold">Produk</th>
                <th className="py-2 font-semibold">Jenis</th>
                <th className="py-2 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {aktivitas.map((baris) => (
                <tr key={`${baris.tanggal}-${baris.produk}`} className="border-b border-border-soft last:border-b-0">
                  <td className="py-3 pr-4 text-[12px] text-text">{tanggalPendek(baris.tanggal)}</td>
                  <td className="py-3 pr-4 text-[12px] text-text">{baris.produk}</td>
                  <td className="py-3 pr-4 text-[12px] text-muted">{baris.jenis}</td>
                  <td className="py-3 text-[12px] text-muted">{baris.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
