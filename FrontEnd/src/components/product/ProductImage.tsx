import { useState } from "react";
import { cn } from "@/lib/cn";
import { FOTO_PLACEHOLDER } from "@/lib/konstanta";

/**
 * Gambar produk: preview & fallback.
 * - Path "/uploads/..." milik backend → ditambahi VITE_API_URL.
 * - width/height eksplisit + aspect-square mencegah CLS (§9).
 * - onError mengganti ke placeholder agar tidak muncul ikon rusak.
 */
export function ProductImage({
  src,
  alt,
  prioritas = false,
  className,
}: {
  src: string;
  alt: string;
  prioritas?: boolean;
  className?: string;
}) {
  const [gagal, setGagal] = useState(false);
  const sumber = gagal ? FOTO_PLACEHOLDER : resolveFoto(src);

  return (
    <img
      src={sumber}
      alt={alt}
      width={600}
      height={600}
      loading={prioritas ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={prioritas ? "high" : "auto"}
      onError={() => setGagal(true)}
      className={cn("aspect-square w-full object-cover", className)}
    />
  );
}

function resolveFoto(src: string): string {
  if (src.startsWith("/uploads")) {
    const base = import.meta.env.VITE_API_URL ?? "";
    return `${base}${src}`;
  }
  return src;
}
