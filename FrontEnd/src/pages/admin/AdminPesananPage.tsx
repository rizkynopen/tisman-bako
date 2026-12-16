import { useMemo, useState } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import { Chip } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { rupiah, tanggalJam, tanggalPendek } from "@/lib/format";
import type { PesananAdmin, StatusPesanan } from "@/types/models";

const FILTER: (StatusPesanan | "Semua")[] = [
  "Semua",
  "Menunggu Pembayaran",
  "Diproses",
  "Dalam Pengiriman",
  "Selesai",
  "Dibatalkan",
];

const WARNA_STATUS: Record<StatusPesanan, string> = {
  "Menunggu Pembayaran": "bg-accent text-bg",
  Diproses: "bg-accent text-bg",
  "Dalam Pengiriman": "bg-accent text-bg",
  Selesai: "bg-ok text-bg",
  Dibatalkan: "bg-danger text-bg",
};

const WARNA_BAYAR: Record<string, string> = {
  Menunggu: "bg-accent text-bg",
  Berhasil: "bg-ok text-bg",
  Kedaluwarsa: "bg-danger text-bg",
};

export default function AdminPesananPage() {
  const { tampilkan } = useToast();
  const { data, loading, error, reload } = useAsync(
    () => api.get<PesananAdmin[]>("/admin/pesanan").then((hasil) => hasil.data),
    [],
  );

  const [filter, setFilter] = useState<(typeof FILTER)[number]>("Semua");
  const [cari, setCari] = useState("");
  const [pilih, setPilih] = useState<PesananAdmin | null>(null);
  const [resi, setResi] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [konfirmasiBatal, setKonfirmasiBatal] = useState(false);
  const [galatBatal, setGalatBatal] = useState<string | null>(null);

  const semua = data ?? [];
  const daftar = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return semua.filter((p) => {
      const cocokStatus = filter === "Semua" || p.status === filter;
      const cocokCari =
        !kata ||
        p.kode.toLowerCase().includes(kata) ||
        (p.nama_pembeli ?? "").toLowerCase().includes(kata) ||
        (p.email_pembeli ?? "").toLowerCase().includes(kata);
      return cocokStatus && cocokCari;
    });
  }, [semua, filter, cari]);

  const bukaDetail = (p: PesananAdmin) => {
    setPilih(p);
    setResi(p.nomor_resi ?? "");
    setGalat(null);
    setGalatBatal(null);
    setKonfirmasiBatal(false);
  };

  const tutupDetail = () => {
    if (mengirim) return;
    setPilih(null);
    setKonfirmasiBatal(false);
  };

  const simpanResi = async () => {
    if (!pilih) return;
    const nomor = resi.trim();
    if (!nomor) {
      setGalat("Nomor resi pengiriman wajib diisi");
      return;
    }
    setGalat(null);
    setMengirim(true);
    try {
      await api.patch<PesananAdmin>(`/admin/pesanan/${pilih.kode}/resi`, { nomor_resi: nomor });
      tampilkan("Nomor resi disimpan. Pesanan dalam pengiriman.");
      setMengirim(false);
      setPilih(null);
      reload();
    } catch (err: unknown) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan nomor resi.");
      setMengirim(false);
    }
  };

  const batalkan = async () => {
    if (!pilih) return;
    setGalatBatal(null);
    setMengirim(true);
    try {
      await api.post<null>(`/admin/pesanan/${pilih.kode}/batalkan`);
      tampilkan("Pesanan dibatalkan.");
      setMengirim(false);
      setKonfirmasiBatal(false);
      setPilih(null);
      reload();
    } catch (err: unknown) {
      setGalatBatal(err instanceof Error ? err.message : "Gagal membatalkan pesanan.");
      setMengirim(false);
    }
  };

  if (loading) return <PageSkeleton jumlah={4} />;
  if (error || !data) {
    return <ErrorState pesan={error ?? "Data pesanan tidak tersedia."} onRetry={reload} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="max-w-[640px]">
        <h1 className="font-display text-[26px] font-extrabold tracking-tight">Kelola Pesanan</h1>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          Pantau transaksi dan input nomor resi pengiriman. Status berjalan berjenjang: Menunggu
          Pembayaran → Diproses → Dalam Pengiriman → Selesai.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTER.map((f) => (
            <Chip key={f} aktif={filter === f} onClick={() => setFilter(f)}>
              {f}
            </Chip>
          ))}
        </div>
        <div className="w-full sm:w-[320px]">
          <Input
            label="Cari kode / pembeli"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="mis. TRX-2026001 atau nama pembeli"
          />
        </div>
      </div>

      {semua.length === 0 ? (
        <EmptyState
          judul="Belum ada pesanan."
          pesan="Pesanan pembeli akan muncul di sini setelah checkout dan pembayaran."
        />
      ) : null}

      {semua.length > 0 && daftar.length === 0 ? (
        <EmptyState
          judul="Tidak ada pesanan yang cocok."
          pesan="Coba ubah filter status atau kata kunci pencarian."
        />
      ) : null}

      {daftar.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border-soft text-[10px] uppercase tracking-[0.14em] text-muted">
                <th className="px-4 py-3 font-semibold">Kode</th>
                <th className="px-4 py-3 font-semibold">Pembeli</th>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Kurir</th>
                <th className="px-4 py-3 font-semibold">Pembayaran</th>
                <th className="px-4 py-3 font-semibold">Status Pesanan</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((p) => (
                <tr key={p.kode} className="border-b border-border-soft last:border-b-0">
                  <td className="px-4 py-3 font-mono text-[12px] font-semibold text-text">{p.kode}</td>
                  <td className="px-4 py-3">
                    <span className="block text-[12px] text-text">{p.nama_pembeli}</span>
                    <span className="block text-[11px] text-muted">{p.email_pembeli}</span>
                  </td>
                  <td className="px-4 py-3 text-[12px] text-text">{tanggalPendek(p.dibuat_at)}</td>
                  <td className="px-4 py-3 text-[12px] text-text">{p.kurir}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
                        WARNA_BAYAR[p.status_pembayaran] ?? "bg-surface-2 text-muted",
                      )}
                    >
                      {p.status_pembayaran}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
                        WARNA_STATUS[p.status],
                      )}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[12px] tabular-nums text-text">{rupiah(p.total)}</td>
                  <td className="px-4 py-3">
                    <Button variant="secondary" ukuran="sm" onClick={() => bukaDetail(p)}>
                      Detail
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <Modal
        buka={pilih !== null}
        judul={pilih ? `Pesanan ${pilih.kode}` : "Detail pesanan"}
        onTutup={tutupDetail}
        aksi={
          pilih ? (
            <>
              {pilih.status === "Menunggu Pembayaran" ? (
                <Button
                  variant="danger"
                  onClick={() => {
                    setGalatBatal(null);
                    setKonfirmasiBatal(true);
                  }}
                  disabled={mengirim}
                >
                  Batalkan Pesanan
                </Button>
              ) : null}
              {pilih.status === "Diproses" && pilih.status_pembayaran === "Berhasil" ? (
                <Button onClick={simpanResi} disabled={mengirim}>
                  {mengirim ? "Menyimpan…" : "Simpan & Kirim"}
                </Button>
              ) : null}
              <Button variant="secondary" onClick={tutupDetail} disabled={mengirim}>
                Tutup
              </Button>
            </>
          ) : undefined
        }
      >
        {pilih ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
                  WARNA_STATUS[pilih.status],
                )}
              >
                {pilih.status}
              </span>
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
                  WARNA_BAYAR[pilih.status_pembayaran] ?? "bg-surface-2 text-muted",
                )}
              >
                Pembayaran: {pilih.status_pembayaran}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-surface-2 px-3 py-3 text-[12px] leading-relaxed text-muted">
              <p>
                <span className="font-semibold text-text">{pilih.nama_pembeli}</span> ·{" "}
                {pilih.email_pembeli}
              </p>
              <p className="mt-1">{tanggalJam(pilih.dibuat_at)}</p>
              <p className="mt-1">
                {pilih.kurir} · Ongkir {rupiah(pilih.ongkir)}
              </p>
              <p className="mt-1">Alamat: {pilih.alamat}</p>
              {pilih.nomor_resi ? (
                <p className="mt-1">
                  Resi: <span className="font-semibold text-text">{pilih.nomor_resi}</span>
                </p>
              ) : null}
            </div>

            <div>
              <p className="text-[13px] font-semibold text-text">Item pesanan</p>
              <div className="mt-2 flex flex-col gap-2">
                {pilih.item.map((it, i) => (
                  <div key={`${it.nama}-${i}`} className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 p-1">
                      <ProductImage src={it.foto} alt="" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-text">
                        {it.nama}
                        {it.varian ? ` · ${it.varian}` : ""}
                      </p>
                      <p className="text-[11px] text-muted">
                        {it.qty} × {rupiah(it.harga)}
                      </p>
                    </div>
                    <span className="text-[12px] font-semibold text-text">
                      {rupiah(it.harga * it.qty)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border-soft pt-3 text-[13px]">
              <span className="text-muted">Total</span>
              <span className="font-display text-[15px] font-bold text-text">{rupiah(pilih.total)}</span>
            </div>

            {pilih.status === "Diproses" && pilih.status_pembayaran === "Berhasil" ? (
              <Input
                label="Nomor resi pengiriman"
                wajib
                value={resi}
                onChange={(e) => setResi(e.target.value)}
                placeholder="Masukkan nomor resi pengiriman"
              />
            ) : null}

            {pilih.status === "Menunggu Pembayaran" ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] leading-relaxed text-muted">
                Pembayaran belum lunas. Input resi tersedia setelah pembayaran diterima.
              </p>
            ) : null}

            {pilih.status === "Dalam Pengiriman" ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] leading-relaxed text-muted">
                Pesanan sedang dikirim. Pembeli dapat menekan &ldquo;Pesanan diterima&rdquo;, atau
                sistem menyelesaikannya otomatis 7 hari setelah resi.
              </p>
            ) : null}

            {pilih.status === "Selesai" ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">
                Pesanan sudah selesai.
              </p>
            ) : null}

            {pilih.status === "Dibatalkan" ? (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-muted">
                Pesanan sudah dibatalkan.
              </p>
            ) : null}

            {galat ? (
              <p
                role="alert"
                className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger"
              >
                {galat}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        buka={konfirmasiBatal}
        judul="Batalkan pesanan?"
        onTutup={() => {
          if (!mengirim) setKonfirmasiBatal(false);
        }}
        aksi={
          <>
            <Button
              variant="secondary"
              onClick={() => setKonfirmasiBatal(false)}
              disabled={mengirim}
            >
              Tidak
            </Button>
            <Button variant="danger" onClick={batalkan} disabled={mengirim}>
              {mengirim ? "Memproses…" : "Ya, batalkan"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[13px] leading-relaxed text-muted">
            Pesanan <span className="font-semibold text-text">{pilih?.kode}</span> akan diubah
            statusnya menjadi <span className="font-semibold text-text">Dibatalkan</span>.
            Pembayaran yang belum lunas akan ditandai kedaluwarsa.
          </p>
          {galatBatal ? (
            <p
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger"
            >
              {galatBatal}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
