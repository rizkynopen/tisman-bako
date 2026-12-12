import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";

/** Emblem + wordmark italic kapital, mengikuti prototype. */
export function Logo({
  ukuran = "md",
  className,
}: {
  ukuran?: "md" | "lg";
  className?: string;
}) {
  const besar = ukuran === "lg";
  return (
    <Link
      to="/"
      aria-label="Tisman Bako — kembali ke beranda"
      className={cn(
        "flex items-center gap-2.5 rounded-full",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        className,
      )}
    >
      <img
        src="/brand/emblem.svg"
        alt=""
        width={48}
        height={48}
        className={cn("shrink-0", besar ? "size-13" : "size-9")}
      />
      <span className={cn("wordmark text-text", besar ? "text-[22px]" : "text-[17px]")}>
        Tisman Bako
      </span>
    </Link>
  );
}
