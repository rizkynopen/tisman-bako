import { cn } from "@/lib/cn";

/**
 * Stepper jumlah dalam satu pill gelap (sesuai prototype).
 * Batas hanya stok — R16/D8.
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

  return (
    <div
      className={cn(
        "inline-flex h-11 items-center gap-0.5 rounded-full border border-border bg-field px-1",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <button
        type="button"
        aria-label={`Kurangi ${label.toLowerCase()}`}
        disabled={nilai <= 1}
        onClick={() => onChange(Math.max(1, nilai - 1))}
        className="grid size-9 place-items-center rounded-full text-base text-muted transition-colors duration-[120ms] hover:text-text disabled:opacity-35"
      >
        −
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-sm font-semibold tabular-nums text-text">
        {nilai}
      </output>
      <button
        type="button"
        aria-label={`Tambah ${label.toLowerCase()}`}
        disabled={nilai >= batas}
        onClick={() => onChange(Math.min(batas, nilai + 1))}
        className="grid size-9 place-items-center rounded-full text-base text-muted transition-colors duration-[120ms] hover:text-text disabled:opacity-35"
      >
        +
      </button>
    </div>
  );
}
