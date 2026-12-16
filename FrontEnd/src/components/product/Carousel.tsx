import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Baris carousel horizontal — kartu terakhir dipotong agar terlihat bisa digeser. */
export function Carousel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "no-scrollbar -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CarouselItem({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("w-[250px] shrink-0 snap-start", className)}>{children}</div>;
}
