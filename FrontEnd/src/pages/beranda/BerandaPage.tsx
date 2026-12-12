import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Carousel, CarouselItem } from "@/components/product/Carousel";
import { CategoryCard, ProductCard } from "@/components/product/ProductCard";
import { ProductImage } from "@/components/product/ProductImage";
import { DemoBadge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTambahKeranjang } from "@/hooks/useTambahKeranjang";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Beranda, Paket, Produk } from "@/types/models";

function JudulBagian({
  judul,
  keterangan,
  tautan,
}: {
  judul: string;
  keterangan?: string;
  tautan?: { to: string; label: string };
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-[26px] font-extrabold leading-tight">{judul}</h2>
        {keterangan ? <p className="mt-1 text-[13px] text-muted">{keterangan}</p> : null}
      </div>
      {tautan ? (
        <Link
          to={tautan.to}
          className="shrink-0 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
        >
          {tautan.label} →
        </Link>
      ) : null}
    </div>
  );
}

function KartuPaket({ paket }: { paket: Paket }) {
  const tambahKeKeranjang = useTambahKeranjang();

  /** Paket ikut masuk keranjang sebagai produk paket di katalog. */
  const sebagaiProduk: Produk = {
    id: paket.produk_id,
    nama: paket.nama,
    kategori: "Paket",
    deskripsi: paket.deskripsi,
    ukuran: "1 set",
    harga: paket.harga_paket,
    stok: 99,
    status_stok: "tersedia",
    foto: paket.foto,
    varian: [],
  };

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="relative flex h-[150px] items-center justify-center bg-surface-2 p-5">
        <span className="absolute left-3 top-3 rounded-full bg-accent/15 px-2.5 py-1 text-[10px] font-bold text-accent">
          Rekomendasi
        </span>
        <ProductImage src={paket.foto} alt={`Ilustrasi ${paket.nama}`} className="max-h-[112px] w-auto" />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="font-display text-[15px] font-bold">{paket.nama}</h3>
        <ul className="flex flex-col gap-1 text-[12px] text-muted">
          {paket.item.map((isi) => (
            <li key={isi.nama} className="flex items-start gap-1.5">
              <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-muted" />
              <span>
                {isi.nama}
                {isi.qty > 1 ? ` ×${isi.qty}` : ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-auto font-display text-lg font-extrabold text-accent">{rupiah(paket.harga_paket)}</p>
        <div className="flex gap-2">
          <Link
            to="/katalog?kategori=Paket"
            className="flex h-9 flex-1 items-center justify-center rounded-full border border-border text-[12px] font-semibold text-text transition-colors duration-[120ms] hover:border-accent/50 hover:bg-surface-2"
          >
            Lihat Detail
          </Link>
          <Button ukuran="sm" className="flex-1 px-2" onClick={() => tambahKeKeranjang(sebagaiProduk)}>
            + Tambah
          </Button>
        </div>
      </div>
    </article>
  );
}

export function BerandaPage() {
  const reduce = useReducedMotion();
  const akar = useRef<HTMLDivElement>(null);
  const { data, loading, error, reload } = useAsync(
    () => api.get<Beranda>("/beranda").then((hasil) => hasil.data),
    [],
  );

  useEffect(() => {
    if (!data || reduce) return;
    let dibatalkan = false;
    let bersih: (() => void) | undefined;

    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (dibatalkan || !akar.current) return;

      gsap.registerPlugin(ScrollTrigger);
      const cakupan = akar.current;
      const konteks = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el, i) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 22 },
            {
              opacity: 1,
              y: 0,
              duration: 0.5,
              ease: "power2.out",
              delay: Math.min(i, 5) * 0.06,
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            },
          );
        });
      }, cakupan);

      /* Jaring aman: konten tidak boleh bergantung pada animasi. */
      const jaringAman = window.setTimeout(() => {
        const tinggiLayar = window.innerHeight;
        gsap.utils.toArray<HTMLElement>("[data-reveal]", cakupan).forEach((el) => {
          const kotak = el.getBoundingClientRect();
          const terlihat = kotak.top < tinggiLayar && kotak.bottom > 0;
          if (terlihat && Number(getComputedStyle(el).opacity) < 0.05) {
            gsap.set(el, { opacity: 1, y: 0 });
          }
        });
      }, 2000);

      bersih = () => {
        window.clearTimeout(jaringAman);
        konteks.revert();
      };
    })();

    return () => {
      dibatalkan = true;
      bersih?.();
    };
  }, [data, reduce]);

  if (loading) {
    return (
      <div className="container-page py-14">
        <PageSkeleton jumlah={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-14">
        <ErrorState pesan={error ?? "Data beranda tidak tersedia."} onRetry={reload} />
      </div>
    );
  }

  const { hero, kategori, pilihan, paket, koleksi } = data;

  return (
    <div ref={akar}>
      {/* Hero */}
      <section className="border-b border-border-soft bg-bg-soft">
        <div className="container-page grid gap-10 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-14">
          <div data-reveal className="flex flex-col gap-5">
            <p className="eyebrow text-muted">{hero.eyebrow}</p>
            <h1 className="font-display text-[38px] font-extrabold leading-[1.06] tracking-tight sm:text-[46px]">
              {hero.judul}
              <br />
              <span className="text-accent">{hero.judul_aksen}</span>
            </h1>
            <p className="max-w-md text-[14px] text-muted">{hero.subjudul}</p>
            <div className="mt-1 flex flex-wrap gap-3">
              <LinkButton to="/katalog">Belanja Sekarang</LinkButton>
              <a href="#paket" className="inline-flex h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold text-text transition-colors duration-[120ms] hover:bg-surface-2">
                Lihat Paket
              </a>
            </div>
          </div>

          <div data-reveal className="relative">
            <div className="flex aspect-[16/10] items-center justify-center gap-8 rounded-2xl bg-surface-2/70 p-8">
              <img src="/img/kategori/tembakau.svg" alt="" className="h-[70%] w-auto" />
              <div className="flex flex-col items-center gap-3">
                <img src="/img/kategori/papir.svg" alt="" className="h-[56%] w-auto" />
                <span className="h-3 w-16 rounded-full bg-accent/30" />
                <span className="h-3 w-10 rounded-full bg-accent/20" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Kategori */}
      <section className="container-page py-12">
        <div data-reveal>
          <JudulBagian judul="Kategori" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {kategori.map((item) => (
              <CategoryCard key={item.nama} kategori={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Pilihan minggu ini */}
      <section className="container-page pb-12">
        <div data-reveal>
          <JudulBagian judul="Pilihan Minggu Ini" tautan={{ to: "/katalog", label: "Lihat semua" }} />
          {pilihan.length === 0 ? (
            <EmptyState
              judul="Belum ada pilihan minggu ini"
              pesan="Katalog masih kosong. Silakan periksa kembali nanti."
              aksi={
                <LinkButton to="/katalog" variant="secondary">
                  Lihat Katalog
                </LinkButton>
              }
            />
          ) : (
            <Carousel>
              {pilihan.map((produk) => (
                <CarouselItem key={produk.id}>
                  <ProductCard produk={produk} />
                </CarouselItem>
              ))}
            </Carousel>
          )}
        </div>
      </section>

      {/* Rekomendasi paket */}
      <section id="paket" className="container-page scroll-mt-20 pb-12">
        <div data-reveal>
          <JudulBagian
            judul="Rekomendasi Paket"
            keterangan="Paket disusun oleh administrator. Isi dan harga adalah data demo."
            tautan={{ to: "/katalog?kategori=Paket", label: "Lihat semua paket" }}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paket.map((item) => (
              <KartuPaket key={item.id} paket={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Koleksi papir & filter */}
      <section className="container-page pb-12">
        <div data-reveal>
          <JudulBagian judul="Koleksi Papir & Filter" tautan={{ to: "/katalog", label: "Lihat semua" }} />
          <Carousel>
            {koleksi.map((produk) => (
              <CarouselItem key={produk.id}>
                <ProductCard produk={produk} />
              </CarouselItem>
            ))}
          </Carousel>
        </div>
      </section>

      {/* Informasi toko */}
      <section className="container-page pb-4">
        <div data-reveal>
          <JudulBagian judul="Informasi Toko" />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="font-display text-[14px] font-bold">Pengiriman</h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                Dikirim lewat ekspedisi ke seluruh Indonesia. Di prototype, pengiriman hanya simulasi.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="flex items-center gap-2 font-display text-[14px] font-bold">
                Alamat toko <DemoBadge />
              </h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">Alamat asli toko belum diisi.</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="flex items-center gap-2 font-display text-[14px] font-bold">
                Jam operasional <DemoBadge />
              </h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">Jam buka asli toko belum diisi.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
