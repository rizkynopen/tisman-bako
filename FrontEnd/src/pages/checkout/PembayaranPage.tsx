import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Steps } from "@/components/ui/Steps";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { useCountdown } from "@/hooks/useCountdown";
import { api } from "@/lib/api";
import { rupiah, sisaWaktu } from "@/lib/format";
import type { InstruksiPembayaran } from "@/types/models";

/** QR contoh: kotak-kotak polos seperti prototype, bukan kode pembayaran aktif. */
function QrContoh() {
  const n = 25;
  const kotak: string[] = [];

  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const gelap = (x * 7 + y * 13 + ((x * y) % 5)) % 3 === 0;
      if (gelap) kotak.push(`M${x} ${y}h1v1h-1z`);
    }
  }

  return (
    <div className="relative mx-auto w-[200px]">
      <svg viewBox={`0 0 ${n} ${n}`} className="h-[200px] w-[200px] rounded-lg bg-white p-2" shapeRendering="crispEdges">
        <path d={kotak.join("")} fill="#1f1714" />
      </svg>
      <span className="absolute inset-0 grid place-items-center">
        <span className="-rotate-12 rounded bg-bg/85 px-3 py-1 font-display text-[13px] font-extrabold tracking-[0.25em] text-accent">
          CONTOH
        </span>
      </span>
    </div>
  );
}

export default function PembayaranPage() {
  const { kode } = useParams<{ kode: string }>();
  const navigate = useNavigate();
  const { tampilkan } = useToast();
  const [memproses, setMemproses] = useState(false);

  const { data, loading, error, reload } = useAsync(
    () => api.get<InstruksiPembayaran>(`/pembayaran/${kode ?? ""}`).then((hasil) => hasil.data),
    [kode],
  );

  const sisa = useCountdown(data?.batas_bayar_at ?? null);

  const simulasiLunas = async () => {
    setMemproses(true);
    try {
      await api.post<null>(`/pembayaran/${kode ?? ""}/simulasi-lunas`);
      tampilkan("Pembayaran diterima. Pesanan sedang diproses.", "sukses");
      navigate("/pesanan", { replace: true });
    } catch (err: unknown) {
      tampilkan(err instanceof Error ? err.message : "Gagal memproses pembayaran.", "galat");
    } finally {
      setMemproses(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page py-10">
        <PageSkeleton jumlah={3} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-10">
        <ErrorState pesan={error ?? "Pesanan tidak ditemukan."} onRetry={reload} />
      </div>
    );
  }

  return (
    <section className="container-page py-6">
      <Steps aktif={2} />

      <div className="mx-auto mt-8 w-full max-w-[478px] rounded-2xl border border-border bg-surface px-8 py-7">
        <h1 className="text-center font-display text-[15px] font-bold">Instruksi pembayaran</h1>

        <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[13px] text-muted">
          Pesanan {data.kode}
          <span className="rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-bg">
            {data.status}
          </span>
        </p>

        <div className="mt-5">
          <QrContoh />
        </div>

        <p className="mt-5 text-center font-display text-[26px] font-extrabold text-accent">
          {rupiah(data.total)}
        </p>

        <p className="mt-3 text-center text-[13px] font-semibold text-text">
          Selesaikan pembayaran dalam {sisaWaktu(sisa)}
        </p>

        <p className="mt-1 text-center text-[12px] text-muted">
          Scan dengan e-wallet atau mobile banking. Ini QR contoh untuk prototype.
        </p>

        <Button className="mt-5 w-full" ukuran="lg" disabled={memproses} onClick={simulasiLunas}>
          {memproses ? "Memproses…" : "Simulasi: pembayaran diterima"}
        </Button>

        <p className="mt-3 text-center">
          <Link to="/checkout" className="text-[13px] font-medium text-accent hover:text-accent-soft">
            ← Ubah pesanan
          </Link>
        </p>
      </div>
    </section>
  );
}
