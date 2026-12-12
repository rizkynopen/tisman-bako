import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Kartu §12: bg-surface, rounded-2xl, border 1 px, padding 24 px. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-border bg-surface p-6", className)} {...props} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-xl bg-surface-2", className)} />;
}
