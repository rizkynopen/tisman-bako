import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Carousel, CarouselItem } from "@/components/product/Carousel";
import { CategoryCard, ProductCard } from "@/components/product/ProductCard";
import { Button, LinkButton } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTambahKeranjang } from "@/hooks/useTambahKeranjang";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Beranda, Paket, Produk } from "@/types/models";

/** Judul section + garis 1 px + tautan kanan (§3.1). */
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
    <div className="mb-4">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-[26px] font-extrabold tracking-[-0.4px]">{judul}</h2>
        {tautan ? (
          <Link
            to={tautan.to}
            className="shrink-0 text-[13px] font-semibold text-accent transition-colors duration-[120ms] hover:text-accent-soft"
          >
            {tautan.label} →
          </Link>
        ) : null}
      </div>
      {keterangan ? <p className="mt-1 text-[12.5px] text-muted">{keterangan}</p> : null}
      <div className="mt-3 h-px w-full bg-border" />
    </div>
  );
}

function KartuPaket({ paket }: { paket: Paket }) {
  const tambahKeKeranjang = useTambahKeranjang();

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
    <article className="flex h-full flex-col overflow-hidden rounded-[24px] border border-border bg-surface-2 shadow-[0_2px_12px_rgba(0,0,0,0.18)]">
      <div className="relative flex h-[190px] items-center justify-center">
        <span className="absolute left-3.5 top-3.5 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-extrabold text-on-accent">
          Rekomendasi
        </span>
        <img src={paket.foto} alt={`Ilustrasi ${paket.nama}`} width={150} height={150} className="h-[150px] w-auto" />
      </div>

      <div className="flex flex-1 flex-col gap-3 px-[22px] py-5">
        <h3 className="font-display text-[19px] font-bold">{paket.nama}</h3>
        <ul className="flex flex-col gap-1 text-[14px] text-muted">
          {paket.item.map((isi) => (
            <li key={isi.nama} className="flex items-start gap-2">
              <span aria-hidden="true">•</span>
              <span>
                {isi.nama}
                {isi.qty > 1 ? ` ×${isi.qty}` : ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-auto font-display text-[17px] font-extrabold text-accent">
          {rupiah(paket.harga_paket)}
        </p>
        <div className="flex gap-2">
          <Link
            to={`/paket/${paket.id}`}
            className="flex h-9 flex-1 items-center justify-center rounded-full border-[1.5px] border-accent text-[13px] font-semibold text-accent transition-colors duration-[120ms] hover:bg-accent/10"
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
      <div className="container-page py-10">
        <PageSkeleton jumlah={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-10">
        <ErrorState pesan={error ?? "Data beranda tidak tersedia."} onRetry={reload} />
      </div>
    );
  }

  const { hero, kategori, pilihan, paket, koleksi } = data;

  return (
    <div ref={akar}>
      {/* Hero — bg surface, px 48 / py 72 */}
      <section className="bg-bg-soft">
        <div className="container-page">
          <div className="grid gap-10 py-[72px] lg:grid-cols-[700px_1fr] lg:items-start">
            <div data-reveal className="flex flex-col gap-[22px]">
              <p className="text-[12px] font-extrabold uppercase tracking-[3px] text-accent">{hero.eyebrow}</p>
              <h1 className="font-display text-[52px] font-extrabold leading-[1] tracking-[-0.035em] sm:text-[72px]">
                {hero.judul}
                <br />
                <span className="text-accent">{hero.judul_aksen}</span>
              </h1>
              <p className="max-w-[520px] text-[17px] text-muted">{hero.subjudul}</p>
              <div className="mt-1 flex flex-wrap gap-3.5">
                <LinkButton to="/katalog" ukuran="lg">
                  Belanja Sekarang
                </LinkButton>
                <a
                  href="#paket"
                  className="inline-flex h-12 items-center justify-center rounded-full border-[1.5px] border-border bg-surface-2 px-[26px] text-[14px] font-semibold text-text transition-colors duration-[120ms] hover:border-accent/50"
                >
                  Lihat Paket
                </a>
              </div>
            </div>

            <div data-reveal className="relative hidden h-[340px] w-[420px] rounded-[28px] border border-border lg:block">
              <img src="/img/kategori/tembakau.svg" alt="" className="absolute left-[34px] top-[30px] h-[210px] w-auto" />
              <img src="/img/kategori/papir.svg" alt="" className="absolute left-[240px] top-[56px] h-[150px] w-auto" />
              <img src="/img/kategori/filter.svg" alt="" className="absolute left-[160px] top-[200px] h-[130px] w-auto" />
            </div>
          </div>
        </div>
      </section>

      {/* Kategori */}
      <section className="container-page py-8">
        <div data-reveal>
          <JudulBagian judul="Kategori" />
          <div className="grid grid-cols-2 gap-[18px] sm:grid-cols-3 lg:grid-cols-5">
            {kategori.map((item) => (
              <CategoryCard key={item.nama} kategori={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Pilihan minggu ini */}
      <section className="container-page py-8">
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
      <section id="paket" className="container-page scroll-mt-24 py-8">
        <div data-reveal>
          <JudulBagian
            judul="Rekomendasi Paket"
            keterangan="Paket disusun oleh administrator. Isi dan harga ditetapkan di database."
            tautan={{ to: "/katalog?kategori=Paket", label: "Lihat semua paket" }}
          />
          <div className="grid gap-[22px] sm:grid-cols-2 lg:grid-cols-3">
            {paket.map((item) => (
              <KartuPaket key={item.id} paket={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Koleksi papir & filter */}
      <section className="container-page py-8">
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
      <section className="container-page pb-6 pt-8">
        <div data-reveal>
          <JudulBagian judul="Informasi Toko" />
          <div className="grid gap-[18px] sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface p-[22px]">
              <h3 className="font-display text-[16px] font-bold">Pengiriman</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                Dikirim lewat ekspedisi ke seluruh Indonesia. Di prototype, pengiriman hanya simulasi.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-[22px]">
              <h3 className="flex items-center gap-2 font-display text-[16px] font-bold">
                Alamat toko
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                Toko Tisman Tasar, Jl. Sembilang No.184A, Kelurahan Lembah Sari, Rumbai Pesisir, Pekanbaru City, Riau 28261
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-[22px]">
              <h3 className="flex items-center gap-2 font-display text-[16px] font-bold">
                Jam operasional
              </h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                08.00 - 22.00 WIB, Senin - Minggu
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
