import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api, unduhBerkas } from "@/lib/api";
import { cn } from "@/lib/cn";
import { rupiah, tanggalPendek } from "@/lib/format";
import { KATEGORI, type LaporanMutasi, type LaporanOmset } from "@/types/models";

const TAB = [
  { kunci: "mutasi", label: "Rekapitulasi Mutasi Stok Gabungan" },
  { kunci: "masuk", label: "Barang Masuk (Restock)" },
  { kunci: "penjualan", label: "Penjualan Produk" },
  { kunci: "keluar", label: "Barang Keluar Non-Penjualan" },
  { kunci: "omset", label: "Omset Bulanan" },
] as const;

type KunciTab = (typeof TAB)[number]["kunci"];

const NAMA_BULAN = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });

function labelBulan(iso: string): string {
  return NAMA_BULAN.format(new Date(`${iso}-01T00:00:00+07:00`));
}

function labelSingkat(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit" }).format(
    new Date(`${iso}-01T00:00:00+07:00`),
  );
}

function ringkasNilai(nilai: number): string {
  if (nilai >= 1_000_000) return `${(nilai / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  return `${Math.round(nilai / 1000)} rb`;
}

const sekarang = new Date();
const bulanIni = `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, "0")}`;
const tanggalAwalBulan = `${bulanIni}-01`;
const tanggalAkhirBulan = `${bulanIni}-${String(
  new Date(sekarang.getFullYear(), sekarang.getMonth() + 1, 0).getDate(),
).padStart(2, "0")}`;

export default function LaporanPage() {
  const { tampilkan } = useToast();
  const [tab, setTab] = useState<KunciTab>("mutasi");
  const [dari, setDari] = useState(tanggalAwalBulan);
  const [sampai, setSampai] = useState(tanggalAkhirBulan);
  const [kategori, setKategori] = useState("");
  const [mengunduh, setMengunduh] = useState(false);

  const { data, loading, error, reload } = useAsync<{ mutasi: LaporanMutasi } | { omset: LaporanOmset }>(
    async () => {
      if (tab === "omset") {
        const hasil = await api.get<LaporanOmset>("/admin/laporan/omset");
        return { omset: hasil.data };
      }
      const kueri = new URLSearchParams({ jenis: tab, dari, sampai });
      if (kategori) kueri.set("kategori", kategori);
      const hasil = await api.get<LaporanMutasi>(`/admin/laporan?${kueri.toString()}`);
      return { mutasi: hasil.data };
    },
    [tab, dari, sampai, kategori],
  );

  const unduhLaporan = async () => {
    setMengunduh(true);
    try {
      const kueri = new URLSearchParams({ jenis: tab, dari, sampai });
      if (kategori) kueri.set("kategori", kategori);
      const { blob, nama } = await unduhBerkas(`/admin/laporan/ekspor?${kueri.toString()}`);
      const url = URL.createObjectURL(blob);
      const tautan = document.createElement("a");
      tautan.href = url;
      tautan.download = nama;
      document.body.appendChild(tautan);
      tautan.click();
      tautan.remove();
      URL.revokeObjectURL(url);
      tampilkan("Laporan berhasil diunduh.");
    } catch (err: unknown) {
      tampilkan(err instanceof Error ? err.message : "Gagal mengunduh laporan.", "galat");
    } finally {
      setMengunduh(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-extrabold tracking-tight">Laporan Produk</h1>
          <p className="mt-1 text-[13px] text-muted">Lihat rekapitulasi dan ekspor laporan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={unduhLaporan} disabled={mengunduh}>
            {mengunduh ? "Menyiapkan…" : "Ekspor Excel"}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TAB.map((item) => (
          <button
            key={item.kunci}
            type="button"
            onClick={() => setTab(item.kunci)}
            aria-pressed={tab === item.kunci}
            className={cn(
              "h-10 rounded-full px-4 text-[13px] font-medium transition-colors duration-[120ms]",
              tab === item.kunci
                ? "bg-accent text-bg"
                : "border border-border text-text hover:border-accent/40 hover:bg-surface-2",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="laporan-dari" className="text-[12px] font-semibold text-text">
            Tanggal awal
          </label>
          <input
            id="laporan-dari"
            type="date"
            value={dari}
            onChange={(e) => setDari(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="laporan-sampai" className="text-[12px] font-semibold text-text">
            Tanggal akhir
          </label>
          <input
            id="laporan-sampai"
            type="date"
            value={sampai}
            onChange={(e) => setSampai(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="laporan-kategori" className="text-[12px] font-semibold text-text">
            Kategori produk
          </label>
          <select
            id="laporan-kategori"
            value={kategori}
            onChange={(e) => setKategori(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          >
            <option value="">Semua kategori</option>
            {KATEGORI.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <Button className="h-11" onClick={reload}>
          Terapkan Filter
        </Button>
        <Button
          variant="secondary"
          className="h-11"
          onClick={() => {
            setDari(tanggalAwalBulan);
            setSampai(tanggalAkhirBulan);
            setKategori("");
            reload();
          }}
        >
          Reset
        </Button>
      </div>

      {loading ? <PageSkeleton jumlah={4} /> : null}
      {!loading && error ? <ErrorState pesan={error} onRetry={reload} /> : null}

      {!loading && !error && data && "mutasi" in data ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="font-display text-[15px] font-bold">Ringkasan periode</h2>
              <div className="mt-4 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-14 text-[12px] text-muted">Masuk</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className="block h-full rounded-full bg-accent"
                      style={{
                        width: `${Math.min(100, (data.mutasi.ringkasan.masuk / Math.max(1, data.mutasi.ringkasan.masuk)) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="w-8 text-right text-[12px] font-semibold text-text">
                    {data.mutasi.ringkasan.masuk}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-14 text-[12px] text-muted">Keluar</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className="block h-full rounded-full bg-danger"
                      style={{
                        width: `${Math.min(100, (data.mutasi.ringkasan.keluar / Math.max(1, data.mutasi.ringkasan.masuk)) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="w-8 text-right text-[12px] font-semibold text-text">
                    {data.mutasi.ringkasan.keluar}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-surface p-5">
              <h2 className="font-display text-[15px] font-bold">Jumlah baris</h2>
              <p className="mt-4 font-display text-[30px] font-extrabold leading-none text-text">
                {data.mutasi.ringkasan.jumlah_baris}
              </p>
              <p className="mt-2 text-[12px] text-muted">transaksi pada periode terpilih</p>
            </section>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full min-w-[940px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Produk</th>
                  <th className="px-4 py-3 font-semibold">Jenis Mutasi</th>
                  <th className="px-4 py-3 font-semibold">Masuk</th>
                  <th className="px-4 py-3 font-semibold">Keluar</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 text-right font-semibold">Sisa Stok</th>
                </tr>
              </thead>
              <tbody>
                {data.mutasi.baris.map((baris) => (
                  <tr key={baris.id} className="border-b border-border-soft last:border-b-0">
                    <td className="px-4 py-3 text-[12px] text-text">{tanggalPendek(baris.tanggal)}</td>
                    <td className="px-4 py-3 text-[12px] text-text">{baris.produk}</td>
                    <td className="px-4 py-3 text-[12px] text-muted">{baris.jenis}</td>
                    <td className="px-4 py-3 text-[12px] tabular-nums text-text">{baris.masuk ?? "-"}</td>
                    <td className="px-4 py-3 text-[12px] tabular-nums text-text">{baris.keluar ?? "-"}</td>
                    <td className="px-4 py-3 text-[12px] text-muted">{baris.keterangan}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums text-text">
                      {baris.sisa_stok}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {!loading && !error && data && "omset" in data ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-surface px-5 py-4">
              <p className="text-[12px] text-muted">Omset periode</p>
              <p className="mt-2 font-display text-[22px] font-extrabold leading-none text-text">
                {rupiah(data.omset.total)}
              </p>
              <p className="mt-1 text-[11px] text-muted">{data.omset.bulan.length} bulan</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface px-5 py-4">
              <p className="text-[12px] text-muted">Rata-rata per bulan</p>
              <p className="mt-2 font-display text-[22px] font-extrabold leading-none text-text">
                {rupiah(data.omset.rata_rata)}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface px-5 py-4">
              <p className="text-[12px] text-muted">Bulan tertinggi</p>
              <p className="mt-2 font-display text-[22px] font-extrabold leading-none text-text">
                {rupiah(data.omset.tertinggi.nilai)}
              </p>
              <p className="mt-1 text-[11px] text-muted">{labelBulan(data.omset.tertinggi.bulan)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface px-5 py-4">
              <p className="text-[12px] text-muted">Omset bulan terakhir</p>
              <p className="mt-2 font-display text-[22px] font-extrabold leading-none text-text">
                {rupiah(data.omset.terakhir.nilai)}
              </p>
              <p className="mt-1 text-[11px] text-muted">{labelBulan(data.omset.terakhir.bulan)}</p>
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[15px] font-bold">Omset per bulan</h2>
            </div>
            <div className="mt-6 flex h-[200px] items-end gap-5">
              {data.omset.bulan.map((titik) => (
                <div key={titik.bulan} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] text-muted">{ringkasNilai(titik.omset)}</span>
                  <div
                    className="w-full rounded-t-md bg-accent/85"
                    style={{
                      height: `${(titik.omset / Math.max(1, ...data.omset.bulan.map((b) => b.omset))) * 78}%`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] text-muted">{labelSingkat(titik.bulan)}</span>
                </div>
              ))}
            </div>
          </section>

          <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
                  <th className="px-4 py-3 font-semibold">Bulan</th>
                  <th className="px-4 py-3 font-semibold">Baris Penjualan</th>
                  <th className="px-4 py-3 font-semibold">Unit Terjual</th>
                  <th className="px-4 py-3 font-semibold">Omset</th>
                  <th className="px-4 py-3 font-semibold">Perubahan vs Bulan Lalu</th>
                </tr>
              </thead>
              <tbody>
                {data.omset.bulan.map((baris) => (
                  <tr key={baris.bulan} className="border-b border-border-soft last:border-b-0">
                    <td className="px-4 py-3 text-[12px] text-text">{labelBulan(baris.bulan)}</td>
                    <td className="px-4 py-3 text-[12px] tabular-nums text-text">{baris.baris_penjualan}</td>
                    <td className="px-4 py-3 text-[12px] tabular-nums text-text">{baris.unit_terjual}</td>
                    <td className="px-4 py-3 text-[12px] font-semibold text-text">{rupiah(baris.omset)}</td>
                    <td className="px-4 py-3 text-[12px] text-text">
                      {baris.perubahan === null ? "-" : `${baris.perubahan > 0 ? "+" : ""}${baris.perubahan}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] leading-relaxed text-muted">
            Omset dihitung dari penjualan produk (jumlah × harga satuan) dan tidak termasuk ongkos kirim.
            Data dihitung dari pembayaran berstatus Berhasil.
          </p>
        </>
      ) : null}

    </div>
  );
}
