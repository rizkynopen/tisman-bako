import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { ProductCard } from "@/components/product/ProductCard";
import { Chip } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { KATEGORI, type Produk } from "@/types/models";
import type { HasilApi } from "@/lib/api";

const UKURAN_HALAMAN = 6;

const OPSI_URUT = [
  { nilai: "new", label: "Terbaru" },
  { nilai: "low", label: "Harga terendah" },
  { nilai: "high", label: "Harga tertinggi" },
] as const;

export function KatalogPage() {
  const [params, setParams] = useSearchParams();

  const q = params.get("q") ?? "";
  const kategori = params.get("kategori") ?? "";
  const sort = params.get("sort") ?? "new";
  const halaman = Math.max(1, Number(params.get("page") ?? "1") || 1);

  const [kataKunci, setKataKunci] = useState(q);
  useEffect(() => setKataKunci(q), [q]);

  const kueri = new URLSearchParams();
  if (q) kueri.set("q", q);
  if (kategori) kueri.set("kategori", kategori);
  kueri.set("sort", sort);
  kueri.set("page", String(halaman));
  kueri.set("per", String(UKURAN_HALAMAN));

  const { data, loading, error, reload } = useAsync<HasilApi<Produk[]>>(
    () => api.get<Produk[]>(`/produk?${kueri.toString()}`),
    [q, kategori, sort, halaman],
  );

  const daftar = data?.data ?? [];
  const meta = data?.meta ?? { page: halaman, per: UKURAN_HALAMAN, total: 0 };
  const totalHalaman = Math.max(1, Math.ceil(meta.total / meta.per));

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
    ubahParam({ q: kataKunci.trim() || null, page: null });
  };

  const reset = () => setParams(new URLSearchParams(), { replace: false });

  return (
    <section className="container-page py-12">
      <div className="mb-8 flex flex-col gap-3">
        <p className="eyebrow text-accent">Katalog</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Semua produk</h1>
        <p className="max-w-2xl text-muted">
          Cari berdasarkan nama, saring per kategori, lalu urutkan sesuai kebutuhan Anda.
        </p>
      </div>

      <div className="mb-8 flex flex-col gap-4">
        <form onSubmit={onCari} className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="cari-produk" className="sr-only">
              Cari produk
            </label>
            <input
              id="cari-produk"
              type="search"
              value={kataKunci}
              onChange={(e) => setKataKunci(e.target.value)}
              placeholder="Cari tembakau, papir, filter…"
              className="h-12 w-full rounded-xl border border-border bg-surface px-4 text-base text-text placeholder:text-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            />
          </div>
          <Button type="submit" className="sm:w-36">
            Cari
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Chip aktif={kategori === ""} onClick={() => ubahParam({ kategori: null, page: null })}>
            Semua
          </Chip>
          {KATEGORI.map((k) => (
            <Chip
              key={k}
              aktif={kategori === k}
              onClick={() => ubahParam({ kategori: k, page: null })}
            >
              {k}
            </Chip>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {meta.total > 0 ? `Menampilkan ${daftar.length} dari ${meta.total} produk` : "Tidak ada produk"}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="urut" className="text-sm text-muted">
              Urutkan
            </label>
            <select
              id="urut"
              value={sort}
              onChange={(e) => ubahParam({ sort: e.target.value, page: null })}
              className="h-11 rounded-full border border-border bg-surface px-4 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              {OPSI_URUT.map((o) => (
                <option key={o.nilai} value={o.nilai}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? <PageSkeleton jumlah={UKURAN_HALAMAN} /> : null}

      {!loading && error ? <ErrorState pesan={error} onRetry={reload} /> : null}

      {!loading && !error && daftar.length === 0 ? (
        <EmptyState
          judul="Produk yang Anda cari tidak ditemukan"
          pesan="Coba kata kunci lain, atau tampilkan semua produk."
          aksi={
            <Button variant="secondary" onClick={reset}>
              Tampilkan semua
            </Button>
          }
        />
      ) : null}

      {!loading && !error && daftar.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {daftar.map((produk) => (
              <ProductCard key={produk.id} produk={produk} />
            ))}
          </div>

          {totalHalaman > 1 ? (
            <nav aria-label="Navigasi halaman" className="mt-10 flex items-center justify-center gap-3">
              <Button
                variant="secondary"
                disabled={meta.page <= 1}
                onClick={() => ubahParam({ page: String(meta.page - 1) })}
              >
                Sebelumnya
              </Button>
              <p className="text-sm text-muted tabular-nums" aria-live="polite">
                Halaman {meta.page} dari {totalHalaman}
              </p>
              <Button
                variant="secondary"
                disabled={meta.page >= totalHalaman}
                onClick={() => ubahParam({ page: String(meta.page + 1) })}
              >
                Berikutnya
              </Button>
            </nav>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
