import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";

/**
 * Logo memakai berkas di /public/brand — ganti logo cukup menimpa berkasnya.
 * `alt` kosong karena nama situs sudah ditulis sebagai teks di sebelahnya.
 */
export function Logo({ ringkas = false, className }: { ringkas?: boolean; className?: string }) {
  return (
    <Link
      to="/"
      aria-label="Tisman Bako — kembali ke beranda"
      className={cn(
        "flex items-center gap-3 rounded-full",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        className,
      )}
    >
      <img src="/brand/logo-mark.svg" alt="" width={40} height={40} className="size-10 shrink-0" />
      {!ringkas ? (
        <span className="font-display text-lg font-extrabold tracking-tight text-text">Tisman Bako</span>
      ) : null}
    </Link>
  );
}
