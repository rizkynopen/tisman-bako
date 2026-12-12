import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { LABEL_STOK } from "@/lib/format";
import type { StatusStok } from "@/types/models";

/** Badge status — warna solid seperti prototype, teks gelap agar kontras. */
const GAYA: Record<StatusStok, string> = {
  tersedia: "bg-ok text-bg",
  menipis: "bg-warn text-bg",
  habis: "bg-danger text-bg",
};

export function Badge({ status, className }: { status: StatusStok; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold leading-none",
        GAYA[status],
        className,
      )}
    >
      {LABEL_STOK[status]}
    </span>
  );
}

/** Penanda data demo di footer/prototype. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-accent/40 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-accent",
        className,
      )}
    >
      Demo
    </span>
  );
}

/** Chip filter — aktif berisi amber, tidak aktif bergaris. */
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
        "h-9 rounded-full px-4 text-[13px] font-medium transition-colors duration-[120ms]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        aktif
          ? "bg-accent text-bg"
          : "border border-border text-muted hover:border-accent/40 hover:text-text",
        className,
      )}
      {...props}
    />
  );
}
