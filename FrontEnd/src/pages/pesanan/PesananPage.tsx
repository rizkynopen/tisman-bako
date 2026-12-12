import { useState } from "react";
import { Link } from "react-router-dom";
import { AkunTabs } from "@/components/layout/AkunTabs";
import { Chip } from "@/components/ui/Badge";
import { LinkButton } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { rupiah, tanggalPendek } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Pesanan, StatusPesanan } from "@/types/models";

const FILTER: (StatusPesanan | "Semua")[] = [
  "Semua",
  "Menunggu Pembayaran",
  "Diproses",
  "Dalam Pengiriman",
  "Selesai",
];

const WARNA_BADGE: Record<StatusPesanan, string> = {
  "Menunggu Pembayaran": "bg-accent text-bg",
  Diproses: "bg-accent text-bg",
  "Dalam Pengiriman": "bg-accent text-bg",
  Selesai: "bg-ok text-bg",
  Dibatalkan: "bg-danger text-bg",
};

export function PesananPage() {
  const [filter, setFilter] = useState<(typeof FILTER)[number]>("Semua");
  const { data, loading, error, reload } = useAsync(
    () => api.get<Pesanan[]>("/pesanan").then((hasil) => hasil.data),
    [],
  );

  const semua = data ?? [];
  const daftar = filter === "Semua" ? semua : semua.filter((p) => p.status === filter);

  return (
    <section className="container-page py-6">
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Akun saya</h1>

      <div className="mt-4">
        <AkunTabs />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {FILTER.map((f) => (
          <Chip key={f} aktif={filter === f} onClick={() => setFilter(f)}>
            {f}
          </Chip>
        ))}
      </div>

      {loading ? (
        <div className="mt-6">
          <PageSkeleton jumlah={2} />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="mt-6">
          <ErrorState pesan={error} onRetry={reload} />
        </div>
      ) : null}

      {!loading && !error && daftar.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            judul="Anda belum memiliki riwayat pesanan."
            pesan="Pesanan yang Anda buat akan muncul di halaman ini."
            aksi={<LinkButton to="/katalog">Lihat katalog produk</LinkButton>}
          />
        </div>
      ) : null}

      {!loading && !error && daftar.length > 0 ? (
        <div className="mt-5 flex flex-col gap-4">
          {daftar.map((pesanan) => (
            <article
              key={pesanan.kode}
              className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface px-5 py-4"
            >
              <div className="min-w-0 flex-1">
                <p className="font-display text-[15px] font-bold text-text">{pesanan.kode}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {tanggalPendek(pesanan.dibuat_at)} · {rupiah(pesanan.total)}
                </p>
                <p className="mt-0.5 truncate text-[12px] text-muted">
                  {pesanan.item
                    .map((i) => `${i.nama}${i.varian ? ` · ${i.varian}` : ""}`)
                    .join(", ")}
                </p>
              </div>

              <span
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold",
                  WARNA_BADGE[pesanan.status],
                )}
              >
                {pesanan.status}
              </span>

              <Link
                to={`/pesanan/${pesanan.kode}`}
                className="flex h-10 shrink-0 items-center justify-center rounded-full border border-border px-5 text-[13px] font-semibold text-text transition-colors duration-[120ms] hover:border-accent/50 hover:bg-surface-2"
              >
                Detail Pesanan
              </Link>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
