import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge, Chip } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Produk } from "@/types/models";

export function ProdukDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tambah } = useCart();
  const { tampilkan } = useToast();

  const { data: produk, loading, error, reload } = useAsync(
    () => api.get<Produk>(`/produk/${id ?? ""}`).then((hasil) => hasil.data),
    [id],
  );

  const [varianId, setVarianId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!produk || produk.varian.length === 0) return;
    const tersedia = produk.varian.find((v) => v.stok > 0) ?? produk.varian[0];
    setVarianId(tersedia.id);
  }, [produk]);

  useEffect(() => {
    setQty(1);
  }, [varianId]);

  const varian = useMemo(
    () => produk?.varian.find((v) => v.id === varianId) ?? null,
    [produk, varianId],
  );

  const daftarBerat = useMemo(
    () => (produk ? Array.from(new Set(produk.varian.map((v) => v.berat))) : []),
    [produk],
  );

  if (loading) {
    return (
      <div className="container-page py-16">
        <PageSkeleton jumlah={4} />
      </div>
    );
  }

  if (error || !produk) {
    return (
      <div className="container-page py-16">
        <ErrorState pesan={error ?? "Produk tidak ditemukan."} onRetry={reload} />
      </div>
    );
  }

  const beratAktif = varian?.berat ?? daftarBerat[0] ?? "";
  const daftarRasa = produk.varian.filter((v) => v.berat === beratAktif);
  const harga = varian?.harga ?? produk.harga;
  const stok = varian?.stok ?? produk.stok;
  const habis = stok <= 0;

  const pilihBerat = (berat: string) => {
    const kandidat =
      produk.varian.find((v) => v.berat === berat && v.stok > 0) ??
      produk.varian.find((v) => v.berat === berat);
    if (kandidat) setVarianId(kandidat.id);
  };

  const pilihRasa = (rasa: string) => {
    const kandidat = produk.varian.find((v) => v.berat === beratAktif && v.rasa === rasa);
    if (kandidat) setVarianId(kandidat.id);
  };

  /** Cek peran sebelum menambah: guest diarahkan login, admin ditolak (R22). */
  const bolehBelanja = (): boolean => {
    if (!user) {
      tampilkan("Silakan masuk sebagai Pembeli untuk berbelanja.", "info");
      navigate("/masuk");
      return false;
    }
    if (user.role !== "pembeli") {
      tampilkan("Akun administrator tidak dapat berbelanja.", "galat");
      return false;
    }
    return true;
  };

  const tambahKeranjang = () => {
    if (habis || !bolehBelanja()) return;
    tambah();
    tampilkan(`${produk.nama} masuk keranjang.`);
  };

  const beliSekarang = () => {
    if (habis || !bolehBelanja()) return;
    navigate("/checkout");
  };

  return (
    <section className="container-page py-10">
      <nav aria-label="Remah roti" className="mb-8 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to="/" className="hover:text-accent">
          Beranda
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/katalog" className="hover:text-accent">
          Katalog
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-text">{produk.nama}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-border bg-surface-2">
          <ProductImage src={produk.foto} alt={`Foto ${produk.nama}`} prioritas />
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <p className="eyebrow text-accent">{produk.kategori}</p>
              <Badge status={produk.status_stok} />
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight">{produk.nama}</h1>
            <p className="font-display text-3xl font-extrabold text-accent">{rupiah(harga)}</p>
            <p className="text-muted">{produk.deskripsi}</p>
          </div>

          {produk.varian.length > 0 ? (
            <div className="flex flex-col gap-5">
              <fieldset className="flex flex-col gap-3">
                <legend className="mb-1 text-sm font-semibold text-text">Berat</legend>
                <div className="flex flex-wrap gap-2">
                  {daftarBerat.map((berat) => (
                    <Chip key={berat} aktif={berat === beratAktif} onClick={() => pilihBerat(berat)}>
                      {berat}
                    </Chip>
                  ))}
                </div>
              </fieldset>

              <fieldset className="flex flex-col gap-3">
                <legend className="mb-1 text-sm font-semibold text-text">Rasa</legend>
                <div className="flex flex-wrap gap-2">
                  {daftarRasa.map((v) => (
                    <Chip
                      key={v.id}
                      aktif={v.id === varianId}
                      onClick={() => pilihRasa(v.rasa)}
                      disabled={v.stok <= 0}
                    >
                      {v.rasa}
                      {v.stok <= 0 ? " (habis)" : ""}
                    </Chip>
                  ))}
                </div>
              </fieldset>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface p-4">
            <QtyStepper nilai={qty} max={Math.max(1, stok)} onChange={setQty} />
            <p className="text-sm text-muted">
              {habis ? (
                <span className="text-danger">Stok habis</span>
              ) : (
                <>Stok tersedia: {stok} · maksimal {stok} per pesanan</>
              )}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button className="flex-1" onClick={tambahKeranjang} disabled={habis} aria-disabled={habis}>
              + Keranjang
            </Button>
            <Button
              className="flex-1"
              variant="secondary"
              onClick={beliSekarang}
              disabled={habis}
              aria-disabled={habis}
            >
              Beli Sekarang
            </Button>
          </div>

          <p className="text-sm text-muted">
            Dikirim dengan J&amp;T Reguler atau JNE Reguler. Pembayaran melalui QRIS dengan batas waktu 15 menit.
          </p>

          <LinkButton to="/katalog" variant="ghost" className="self-start px-0">
            ← Kembali ke Katalog
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
