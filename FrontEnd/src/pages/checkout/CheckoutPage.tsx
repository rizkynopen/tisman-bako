import { LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** Placeholder checkout — dimuat lazy (NFR-06: admin & checkout lewat React.lazy). */
export default function CheckoutPage() {
  return (
    <section className="container-page py-12">
      <div className="flex flex-col gap-3">
        <p className="eyebrow text-accent">Checkout</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Checkout &amp; pembayaran QRIS</h1>
        <p className="max-w-2xl text-muted">
          Halaman ini dikerjakan pada Fase 4. Yang akan ada di sini: alamat pengiriman, pilihan kurir, ringkasan biaya
          dari backend, centang syarat &amp; ketentuan, lalu instruksi QRIS dengan hitung mundur 15 menit.
        </p>
      </div>

      <Card className="mt-8 flex flex-col gap-4">
        <h2 className="font-display text-lg font-bold">Yang sudah diputuskan</h2>
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li>• Ongkir memakai tabel zona (D9): zona A kode pos 28111, zona B kode pos lain.</li>
          <li>• Nominal QRIS dihitung backend, bukan frontend.</li>
          <li>• Harga, ongkir, dan total tidak pernah dihitung di browser.</li>
        </ul>
      </Card>

      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton to="/katalog">Lanjut Belanja</LinkButton>
        <LinkButton to="/keranjang" variant="secondary">
          Kembali ke Keranjang
        </LinkButton>
      </div>
    </section>
  );
}
