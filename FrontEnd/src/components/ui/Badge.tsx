import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { LABEL_STOK } from "@/lib/format";
import type { StatusStok } from "@/types/models";

/** Badge §2.2: pill px 10 / py 3, 12px SemiBold, latar lembut + teks terang. */
const GAYA: Record<StatusStok, string> = {
  tersedia: "bg-ok-bg text-ok",
  menipis: "bg-warn-bg text-warn",
  habis: "bg-danger-bg text-danger",
};

export function Badge({ status, className }: { status: StatusStok; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-[3px] text-[12px] font-semibold leading-none",
        GAYA[status],
        className,
      )}
    >
      {LABEL_STOK[status]}
    </span>
  );
}

/** Penanda data demo. */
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

/** Chip filter §2.11: aktif amber, tidak aktif surface-2. */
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
        "h-9 rounded-full px-5 text-[13px] font-semibold transition-colors duration-[120ms]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        aktif
          ? "bg-accent text-on-accent"
          : "border border-border bg-surface-2 text-muted hover:text-text",
        className,
      )}
      {...props}
    />
  );
}
