import { cn } from "@/lib/cn";

const TAHAP = ["Alamat", "Pengiriman", "Pembayaran", "Status"] as const;

/** Indikator 4 tahap checkout seperti prototype. */
export function Steps({ aktif }: { aktif: number }) {
  return (
    <ol className="flex w-full items-center" aria-label="Tahapan checkout">
      {TAHAP.map((label, i) => {
        const selesai = i < aktif;
        const sedang = i === aktif;
        return (
          <li key={label} className={cn("flex items-center", i > 0 && "flex-1")}>
            {i > 0 ? (
              <span
                aria-hidden="true"
                className={cn("mx-3 h-px flex-1", i <= aktif ? "bg-accent/45" : "bg-border")}
              />
            ) : null}
            <span className="flex shrink-0 items-center gap-2">
              <span
                aria-current={sedang ? "step" : undefined}
                className={cn(
                  "grid size-6 place-items-center rounded-full text-[11px] font-bold",
                  selesai
                    ? "bg-accent text-bg"
                    : "border border-border text-muted",
                  sedang && "border-text/40 text-text",
                )}
              >
                {selesai ? "✓" : i + 1}
              </span>
              <span
                className={cn(
                  "text-[13px]",
                  sedang ? "font-semibold text-text" : selesai ? "text-text" : "text-muted",
                )}
              >
                {label}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
