import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { CategoryCard, ProductCard } from "@/components/product/ProductCard";
import { ProductImage } from "@/components/product/ProductImage";
import { Badge } from "@/components/ui/Badge";
import { buttonClass, LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { FOTO_PLACEHOLDER } from "@/lib/konstanta";
import type { Beranda } from "@/types/models";

export function BerandaPage() {
  const reduce = useReducedMotion();
  const akar = useRef<HTMLDivElement>(null);
  const { data, loading, error, reload } = useAsync(
    () => api.get<Beranda>("/beranda").then((hasil) => hasil.data),
    [],
  );

  /* Scroll reveal — GSAP hanya di beranda, diimpor lazy, mati saat reduced motion. */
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
        const target = gsap.utils.toArray<HTMLElement>("[data-reveal]");
        target.forEach((el, i) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 24 },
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

      /*
       * Jaring aman: bila ScrollTrigger gagal (mis. RAF di-throttle browser
       * latar, atau plugin tidak sempat memuat), elemen yang sudah berada di
       * layar dipaksa tampil. Konten tidak boleh bergantung pada animasi.
       */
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
      <div className="container-page py-16">
        <PageSkeleton jumlah={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-16">
        <ErrorState pesan={error ?? "Data beranda tidak tersedia."} onRetry={reload} />
      </div>
    );
  }

  const { hero, kategori, pilihan, paket } = data;
  const sorotan = pilihan[0];

  return (
    <div ref={akar}>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/40">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-accent/10 blur-3xl"
        />
        <div className="container-page grid gap-12 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div data-reveal className="flex flex-col gap-6">
            <p className="eyebrow text-accent">{hero.eyebrow}</p>
            <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              {hero.judul}
            </h1>
            <p className="max-w-xl text-lg text-muted">{hero.subjudul}</p>
            <div className="flex flex-wrap gap-3">
              <LinkButton to="/katalog">Belanja Sekarang</LinkButton>
              <a href="#paket" className={buttonClass("secondary")}>
                Lihat Paket
              </a>
            </div>
            <dl className="grid max-w-md grid-cols-3 gap-4 border-t border-border/60 pt-6">
              <div>
                <dt className="text-sm text-muted">Kategori</dt>
                <dd className="font-display text-2xl font-extrabold">{kategori.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Kurir</dt>
                <dd className="font-display text-2xl font-extrabold">2</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Bayar</dt>
                <dd className="font-display text-2xl font-extrabold">QRIS</dd>
              </div>
            </dl>
          </div>

          <div data-reveal className="relative">
            <div className="glass overflow-hidden rounded-2xl p-3 shadow-glow">
              <ProductImage
                src={sorotan?.foto ?? FOTO_PLACEHOLDER}
                alt={sorotan ? `Foto ${sorotan.nama}` : "Ilustrasi produk"}
                prioritas
                className="rounded-xl"
              />
              {sorotan ? (
                <div className="flex items-center justify-between gap-4 px-2 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold">{sorotan.nama}</p>
                    <p className="text-sm text-muted">{sorotan.kategori}</p>
                  </div>
                  <p className="shrink-0 font-display text-lg font-extrabold text-accent">
                    {rupiah(sorotan.harga)}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Kategori */}
      <section className="container-page py-16">
        <div data-reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-accent">Kategori</p>
            <h2 className="font-display text-[32px] font-extrabold leading-tight">Lima rak, satu toko</h2>
          </div>
          <Link to="/katalog" className="text-sm font-semibold text-accent hover:text-accent-soft">
            Lihat semua produk →
          </Link>
        </div>
        <div data-reveal className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {kategori.map((item) => (
            <CategoryCard key={item.nama} kategori={item} />
          ))}
        </div>
      </section>

      {/* Pilihan minggu ini */}
      <section className="container-page py-16">
        <div data-reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-accent">Pilihan Minggu Ini</p>
            <h2 className="font-display text-[32px] font-extrabold leading-tight">Sedang banyak dicari</h2>
            <p className="max-w-xl text-sm text-muted">
              Harga dan stok ditampilkan dari server — bukan angka tetap di halaman.
            </p>
          </div>
        </div>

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
          <div data-reveal className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {pilihan.map((produk) => (
              <ProductCard key={produk.id} produk={produk} />
            ))}
          </div>
        )}
      </section>

      {/* Rekomendasi paket */}
      <section id="paket" className="container-page scroll-mt-24 py-16">
        <div data-reveal className="mb-8 flex flex-col gap-2">
          <p className="eyebrow text-accent">Rekomendasi Paket</p>
          <h2 className="font-display text-[32px] font-extrabold leading-tight">Beli sekali, racik langsung</h2>
        </div>
        <div data-reveal className="grid gap-6 lg:grid-cols-2">
          {paket.map((item) => (
            <Card key={item.id} className="flex flex-col gap-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <h3 className="font-display text-xl font-bold leading-snug">{item.nama}</h3>
                  <p className="text-sm text-muted">{item.deskripsi}</p>
                </div>
                <Badge status="tersedia" />
              </div>
              <ul className="flex flex-col gap-2 border-y border-border/60 py-4 text-sm">
                {item.item.map((isi) => (
                  <li key={isi.nama} className="flex items-center justify-between gap-3 text-muted">
                    <span>{isi.nama}</span>
                    <span className="tabular-nums">×{isi.qty}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-4">
                <p className="font-display text-2xl font-extrabold text-accent">{rupiah(item.harga_paket)}</p>
                <LinkButton to="/keranjang" variant="secondary">
                  Pilih Paket
                </LinkButton>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
