import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { LABEL_STOK } from "@/lib/format";
import type { StatusStok } from "@/types/models";

const GAYA: Record<StatusStok, string> = {
  tersedia: "border-ok/30 bg-ok/10 text-ok",
  menipis: "border-warn/30 bg-warn/10 text-warn",
  habis: "border-danger/30 bg-danger/10 text-danger",
};

/** Badge §12 — warna otomatis dari status stok, bukan dipilih manual. */
export function Badge({ status, className }: { status: StatusStok; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
        GAYA[status],
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {LABEL_STOK[status]}
    </span>
  );
}

export function Chip({
  aktif = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { aktif?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      className={cn(
        "h-11 rounded-full border px-5 text-sm font-medium transition-colors duration-[120ms]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        aktif
          ? "border-accent bg-accent/10 text-accent"
          : "border-border text-muted hover:border-muted/40 hover:text-text",
        className,
      )}
      {...props}
    />
  );
}
