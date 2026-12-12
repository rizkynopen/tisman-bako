import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border/60 bg-surface/40">
      <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-display text-lg font-extrabold tracking-tight">Tisman Bako</p>
          <p className="max-w-sm text-sm text-muted">
            Toko tembakau dan perlengkapan racik. Melayani pengiriman J&amp;T Reguler dan JNE Reguler.
          </p>
          <p className="text-xs text-muted/80">Produk hanya untuk pembeli berusia 21 tahun ke atas.</p>
        </div>

        <nav aria-label="Tautan kaki" className="flex flex-col gap-2 text-sm">
          <Link to="/katalog" className="text-muted transition-colors duration-[120ms] hover:text-accent">
            Katalog
          </Link>
          <Link to="/masuk" className="text-muted transition-colors duration-[120ms] hover:text-accent">
            Masuk
          </Link>
          <Link to="/daftar" className="text-muted transition-colors duration-[120ms] hover:text-accent">
            Daftar
          </Link>
        </nav>
      </div>
    </footer>
  );
}
