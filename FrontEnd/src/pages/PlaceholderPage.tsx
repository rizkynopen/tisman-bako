import { LinkButton } from "@/components/ui/Button";

export function NotFoundPage() {
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-5 py-16 text-center">
      <p className="eyebrow text-accent">404</p>
      <h1 className="font-display text-5xl font-extrabold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="max-w-lg text-muted">
        Alamat yang Anda buka tidak tersedia. Mungkin tautannya salah, atau halaman sudah dipindahkan.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <LinkButton to="/">Kembali ke Beranda</LinkButton>
        <LinkButton to="/katalog" variant="secondary">
          Lihat Katalog
        </LinkButton>
      </div>
    </section>
  );
}
