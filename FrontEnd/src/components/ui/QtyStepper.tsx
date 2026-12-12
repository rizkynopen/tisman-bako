import { cn } from "@/lib/cn";

/**
 * Stepper jumlah — R16/D8: batas hanya stok, bukan angka karangan.
 * Umpan balik ≤ 200 ms, tanpa toast yang menutupi layar.
 */
export function QtyStepper({
  nilai,
  max,
  onChange,
  label = "Jumlah",
  className,
}: {
  nilai: number;
  max: number;
  onChange: (nilaiBaru: number) => void;
  label?: string;
  className?: string;
}) {
  const batas = Math.max(0, max);
  const bisaKurang = nilai > 1;
  const bisaTambah = nilai < batas;

  return (
    <div className={cn("inline-flex items-center gap-1", className)}>
      <span className="sr-only">{label}</span>
      <button
        type="button"
        aria-label={`Kurangi ${label.toLowerCase()}`}
        disabled={!bisaKurang}
        onClick={() => onChange(Math.max(1, nilai - 1))}
        className="flex size-11 items-center justify-center rounded-full border border-border text-lg text-text transition-colors duration-[120ms] hover:bg-surface-2 disabled:opacity-40"
      >
        −
      </button>
      <output
        aria-live="polite"
        className="min-w-12 text-center text-base font-semibold tabular-nums text-text"
      >
        {nilai}
      </output>
      <button
        type="button"
        aria-label={`Tambah ${label.toLowerCase()}`}
        disabled={!bisaTambah}
        onClick={() => onChange(Math.min(batas, nilai + 1))}
        className="flex size-11 items-center justify-center rounded-full border border-border text-lg text-text transition-colors duration-[120ms] hover:bg-surface-2 disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
