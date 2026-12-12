import { LinkButton } from "@/components/ui/Button";

/**
 * Halaman yang belum dikerjakan pada fase ini.
 * Sengaja tetap punya rute + penjelasan agar tidak ada tombol mati (DoD §14).
 */
export function PlaceholderPage({
  judul,
  ringkas,
  catatan,
}: {
  judul: string;
  ringkas: string;
  catatan: string;
}) {
  return (
    <section className="container-page py-16">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <p className="eyebrow text-accent">Segera hadir</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{judul}</h1>
        <p className="text-lg text-muted">{ringkas}</p>
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-5 py-4 text-sm text-muted">
          {catatan}
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton to="/katalog">Lihat Katalog</LinkButton>
          <LinkButton to="/" variant="secondary">
            Kembali ke Beranda
          </LinkButton>
        </div>
      </div>
    </section>
  );
}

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
