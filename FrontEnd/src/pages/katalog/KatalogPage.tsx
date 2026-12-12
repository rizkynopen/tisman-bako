import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ProductCard } from "@/components/product/ProductCard";
import { Chip } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { api, type HasilApi } from "@/lib/api";
import { KATEGORI, type Produk } from "@/types/models";

const AWAL_TAMPIL = 8;

const OPSI_URUT = [
  { nilai: "new", label: "Terbaru" },
  { nilai: "low", label: "Harga terendah" },
  { nilai: "high", label: "Harga tertinggi" },
] as const;

const OPSI_HARGA = [
  { nilai: "", label: "Semua harga", min: "", max: "" },
  { nilai: "murah", label: "Di bawah Rp20.000", min: "", max: "20000" },
  { nilai: "menengah", label: "Rp20.000 – Rp50.000", min: "20000", max: "50000" },
  { nilai: "mahal", label: "Di atas Rp50.000", min: "50000", max: "" },
] as const;

export function KatalogPage() {
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const kategori = params.get("kategori") ?? "";
  const sort = params.get("sort") ?? "new";
  const rentang = params.get("harga") ?? "";
  const [tampil, setTampil] = useState(AWAL_TAMPIL);
  const [kataKunci, setKataKunci] = useState(q);

  useEffect(() => setKataKunci(q), [q]);
  useEffect(() => setTampil(AWAL_TAMPIL), [q, kategori, sort, rentang]);

  const kueri = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (kategori) p.set("kategori", kategori);
    p.set("sort", sort);
    p.set("per", String(tampil));
    const min = OPSI_HARGA.find((o) => o.nilai === rentang)?.min;
    const max = OPSI_HARGA.find((o) => o.nilai === rentang)?.max;
    if (min) p.set("harga_min", min);
    if (max) p.set("harga_max", max);
    return p.toString();
  }, [q, kategori, sort, rentang, tampil]);

  const { data, loading, error, reload } = useAsync<HasilApi<Produk[]>>(
    () => api.get<Produk[]>(`/produk?${kueri}`),
    [kueri],
  );

  const daftar = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const adaLebih = daftar.length < total;

  const ubahParam = (perubahan: Record<string, string | null>) => {
    const berikut = new URLSearchParams(params);
    for (const [kunci, nilai] of Object.entries(perubahan)) {
      if (nilai === null || nilai === "") berikut.delete(kunci);
      else berikut.set(kunci, nilai);
    }
    setParams(berikut, { replace: false });
  };

  const onCari = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ubahParam({ q: kataKunci.trim() || null });
  };

  const reset = () => {
    setParams(new URLSearchParams(), { replace: false });
    setKataKunci("");
  };

  return (
    <section className="container-page py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
      >
        <span aria-hidden="true">‹</span> Kembali ke Beranda
      </Link>

      <div className="mt-4 flex flex-col gap-1.5">
        <h1 className="font-display text-[34px] font-extrabold tracking-tight">Katalog produk</h1>
        <p className="text-[13px] text-muted">
          Tembakau racik, papir, filter, dan paket pilihan. Cari atau saring sesuai kebutuhanmu.
        </p>
      </div>

      <form onSubmit={onCari} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="cari-produk" className="sr-only">
            Cari produk
          </label>
          <input
            id="cari-produk"
            type="search"
            value={kataKunci}
            onChange={(e) => setKataKunci(e.target.value)}
            placeholder="Cari produk"
            className="h-12 w-full rounded-full border border-border bg-field px-5 text-sm text-text placeholder:text-muted/50 focus-visible:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          />
        </div>
        <Button type="submit" ukuran="lg">
          Cari
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Chip aktif={kategori === ""} onClick={() => ubahParam({ kategori: null })}>
          Semua
        </Chip>
        {KATEGORI.map((k) => (
          <Chip key={k} aktif={kategori === k} onClick={() => ubahParam({ kategori: k })}>
            {k}
          </Chip>
        ))}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label htmlFor="saring-harga" className="sr-only">
            Saring harga
          </label>
          <select
            id="saring-harga"
            value={rentang}
            onChange={(e) => ubahParam({ harga: e.target.value || null })}
            className="h-9 rounded-xl border border-border bg-surface px-3 text-[13px] text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {OPSI_HARGA.map((o) => (
              <option key={o.nilai} value={o.nilai}>
                {o.label}
              </option>
            ))}
          </select>

          <label htmlFor="urut" className="sr-only">
            Urutkan
          </label>
          <select
            id="urut"
            value={sort}
            onChange={(e) => ubahParam({ sort: e.target.value })}
            className="h-9 rounded-xl border border-border bg-surface px-3 text-[13px] text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {OPSI_URUT.map((o) => (
              <option key={o.nilai} value={o.nilai}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-4 text-[13px] text-muted" aria-live="polite">
        Menampilkan {daftar.length} dari {total} produk
      </p>

      {loading ? (
        <div className="mt-6">
          <PageSkeleton jumlah={AWAL_TAMPIL} />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="mt-6">
          <ErrorState pesan={error} onRetry={reload} />
        </div>
      ) : null}

      {!loading && !error && daftar.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            judul="Produk yang Anda cari tidak ditemukan"
            pesan="Coba kata kunci lain, atau tampilkan semua produk."
            aksi={
              <Button variant="secondary" onClick={reset}>
                Tampilkan semua
              </Button>
            }
          />
        </div>
      ) : null}

      {!loading && !error && daftar.length > 0 ? (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {daftar.map((produk) => (
              <ProductCard key={produk.id} produk={produk} />
            ))}
          </div>

          {adaLebih ? (
            <div className="mt-10 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setTampil((n) => n + AWAL_TAMPIL)}
                aria-label="Muat lebih banyak produk"
                className="flex size-12 items-center justify-center rounded-full border border-border text-xl text-text transition-colors duration-[120ms] hover:border-accent/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                +
              </button>
              <span className="text-[12px] text-muted">Muat Lebih Banyak</span>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
