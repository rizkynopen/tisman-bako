import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/** State kosong §9: pesan + aksi, bukan halaman kosong tanpa penjelasan. */
export function EmptyState({
  judul,
  pesan,
  aksi,
  className,
}: {
  judul: string;
  pesan: string;
  aksi?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border px-6 py-16 text-center",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full border border-border bg-surface-2 text-muted"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M4 7h16M4 12h10M4 17h7" strokeLinecap="round" />
        </svg>
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-xl font-bold text-text">{judul}</h3>
        <p className="max-w-md text-sm text-muted">{pesan}</p>
      </div>
      {aksi}
    </div>
  );
}

/** State error §9: selalu ada tombol "Coba lagi", bukan hanya pesan. */
export function ErrorState({
  pesan,
  onRetry,
  className,
}: {
  pesan: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl border border-danger/30 bg-danger/5 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-bold text-text">Data gagal dimuat</h3>
        <p className="max-w-md text-sm text-muted">{pesan}</p>
      </div>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}

/** Kerangka halaman data — bentuknya menyerupai konten, bukan spinner kosong. */
export function PageSkeleton({ jumlah = 6 }: { jumlah?: number }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat data…</span>
      <div className="flex flex-col gap-3">
        <div className="h-8 w-64 animate-pulse rounded-xl bg-surface-2" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded-xl bg-surface-2" />
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: jumlah }).map((_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
            <div className="aspect-square w-full animate-pulse rounded-xl bg-surface-2" />
            <div className="h-4 w-3/4 animate-pulse rounded-xl bg-surface-2" />
            <div className="h-4 w-1/2 animate-pulse rounded-xl bg-surface-2" />
          </div>
        ))}
      </div>
    </div>
  );
}
