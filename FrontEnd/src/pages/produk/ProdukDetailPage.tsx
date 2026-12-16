import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge, Chip } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { useTambahKeranjang } from "@/hooks/useTambahKeranjang";
import { api } from "@/lib/api";
import { simpanBeliSekarang } from "@/lib/beliSekarang";
import { rupiah } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import type { OpsiProduk, Produk } from "@/types/models";

export function ProdukDetailPage() {
  const { id } = useParams<{ id: string }>();
  const tambahKeKeranjang = useTambahKeranjang();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tampilkan } = useToast();

  const { data, loading, error, reload } = useAsync(async () => {
    const utama = await api.get<Produk>(`/produk/${id ?? ""}`);
    const sejenis = await api.get<Produk[]>(
      `/produk?kategori=${encodeURIComponent(utama.data.kategori)}&per=6`,
    );
    return {
      produk: utama.data,
      terkait: sejenis.data.filter((p) => p.id !== utama.data.id).slice(0, 4),
    };
  }, [id]);
  const opsi = useAsync<OpsiProduk[]>(
    () => api.get<OpsiProduk[]>("/opsi").then((hasil) => hasil.data),
    [],
  );

  const [varianId, setVarianId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [pelengkap, setPelengkap] = useState<number[]>([]);

  const produk = data?.produk ?? null;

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

  if (loading) {
    return (
      <div className="container-page py-12">
        <PageSkeleton jumlah={4} />
      </div>
    );
  }

  if (error || !produk) {
    return (
      <div className="container-page py-12">
        <ErrorState pesan={error ?? "Produk tidak ditemukan."} onRetry={reload} />
      </div>
    );
  }

  const daftarBerat = Array.from(new Set(produk.varian.map((v) => v.berat)));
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

  const opsiTersedia = opsi.data ?? [];
  const opsiTerpilih = opsiTersedia.filter(
    (o) => pelengkap.includes(o.produk_id) && o.stok > 0,
  );

  const togglePelengkap = (produkId: number) => {
    setPelengkap((daftar) =>
      daftar.includes(produkId)
        ? daftar.filter((n) => n !== produkId)
        : [...daftar, produkId],
    );
  };

  /** Guard yang sama dengan "+ Keranjang": guest ke login, admin ditolak (R22). */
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

  /** UC-13: langsung checkout tanpa menyentuh keranjang. */
  const beliSekarang = () => {
    if (habis || !bolehBelanja()) return;
    simpanBeliSekarang([
      {
        kunci: `${produk.id}-${varian?.id ?? 0}`,
        produk_id: produk.id,
        varian_id: varian?.id ?? null,
        nama: produk.nama,
        ukuran: produk.ukuran,
        varian: varian ? `${varian.berat} · ${varian.rasa}` : null,
        harga,
        qty,
        stok,
        foto: produk.foto,
        opsi: opsiTerpilih.map((o) => ({
          produk_id: o.produk_id,
          nama: o.nama,
          harga: o.harga,
          qty: 1,
          foto: o.foto,
        })),
      },
    ]);
    navigate("/beli-sekarang");
  };

  return (
    <section className="container-page py-8">
      <Link
        to="/katalog"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
      >
        <span aria-hidden="true">‹</span> Kembali ke katalog
      </Link>

      <div className="mt-5 grid gap-10 lg:grid-cols-[1fr_1fr]">
        {/* Galeri */}
        <div className="flex flex-col gap-3">
          <div className="relative flex aspect-square items-center justify-center rounded-2xl border border-border bg-surface-2 p-10">
            <ProductImage src={produk.foto} alt={`Ilustrasi ${produk.nama}`} prioritas />
            <span className="absolute bottom-3 right-4 text-[10px] text-muted/50">Foto produk</span>
          </div>
          <div className="flex gap-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={
                  i === 0
                    ? "flex size-[68px] items-center justify-center rounded-xl border border-accent/60 bg-surface-2 p-2"
                    : "flex size-[68px] items-center justify-center rounded-xl border border-border bg-surface-2 p-2"
                }
              >
                <ProductImage src={produk.foto} alt="" className="opacity-80" />
              </div>
            ))}
          </div>
        </div>

        {/* Info & pembelian */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2.5">
            <Badge status={produk.status_stok} className="w-fit" />
            <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-tight">
              {produk.nama}
            </h1>
            <p className="font-display text-[26px] font-extrabold text-accent">{rupiah(harga)}</p>
          </div>

          {produk.varian.length > 0 ? (
            <div className="flex flex-col gap-3 border-t border-border-soft pt-4">
              <fieldset className="flex flex-col gap-2">
                <legend className="text-[13px] text-muted">Berat</legend>
                <div className="flex flex-wrap gap-2">
                  {daftarBerat.map((berat) => (
                    <Chip key={berat} aktif={berat === beratAktif} onClick={() => pilihBerat(berat)}>
                      {berat}
                    </Chip>
                  ))}
                </div>
              </fieldset>

              <fieldset className="flex flex-col gap-2">
                <legend className="text-[13px] text-muted">Varian rasa</legend>
                <div className="flex flex-wrap gap-2">
                  {daftarRasa.map((v) => (
                    <Chip
                      key={v.id}
                      aktif={v.id === varianId}
                      onClick={() => pilihRasa(v.rasa)}
                      disabled={v.stok <= 0}
                      className={v.stok <= 0 ? "opacity-45" : undefined}
                    >
                      {v.rasa}
                    </Chip>
                  ))}
                </div>
              </fieldset>
            </div>
          ) : null}

          {opsiTersedia.length > 0 ? (
            <div className="flex flex-col gap-2 border-t border-border-soft pt-4">
              <p className="text-[13px] text-muted">Lengkapi dengan komponen lain (opsional)</p>
              <div className="flex flex-col gap-2">
                {opsiTersedia.map((item) => (
                  <label
                    key={item.produk_id}
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-field px-3 py-2.5"
                  >
                    <input
                      type="checkbox"
                      checked={pelengkap.includes(item.produk_id)}
                      onChange={() => togglePelengkap(item.produk_id)}
                      disabled={item.stok <= 0}
                      className="size-4 accent-accent disabled:opacity-40"
                    />
                    {item.foto ? (
                      <img src={item.foto} alt="" width={24} height={24} className="size-6" />
                    ) : null}
                    <span className="flex-1 text-[13px] text-text">{item.nama}</span>
                    <span className="text-[13px] font-semibold text-accent">
                      + {rupiah(item.harga)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 border-t border-border-soft pt-4">
            <QtyStepper nilai={qty} max={Math.max(1, stok)} onChange={setQty} />
            <Button className="h-11 min-w-[140px] flex-1" disabled={habis} onClick={beliSekarang}>
              Beli Sekarang
            </Button>
            <Button
              variant="secondary"
              className="h-11"
              disabled={habis}
              onClick={() => void tambahKeKeranjang(produk, varian, opsiTerpilih)}
            >
              + Keranjang
            </Button>
          </div>

          <div className="flex flex-col gap-1 text-[12px] text-muted">
            <p>Komponen pelengkap yang dipilih ikut masuk ke keranjang atau langsung checkout.</p>
            {habis ? <p className="text-danger">Stok habis — belum bisa dibeli.</p> : null}
            {!habis && produk.varian.length > 0 ? <p>Stok tersedia: {stok}</p> : null}
          </div>

          <p className="border-t border-border-soft pt-4 text-[13px] leading-relaxed text-muted">
            {produk.deskripsi}
          </p>
        </div>
      </div>

      {data && data.terkait.length > 0 ? (
        <div className="mt-14">
          <h2 className="font-display text-[26px] font-extrabold">Produk Terkait</h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.terkait.map((item) => (
              <ProductCard key={item.id} produk={item} />
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-10">
        <LinkButton to="/katalog" variant="secondary" ukuran="sm">
          ← Kembali ke Katalog
        </LinkButton>
      </div>
    </section>
  );
}
