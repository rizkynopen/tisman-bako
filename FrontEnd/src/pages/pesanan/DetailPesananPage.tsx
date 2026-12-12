import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { rupiah, tanggalPendek } from "@/lib/format";
import type { Pesanan } from "@/types/models";

type JenisIkon = "wallet" | "box" | "truck" | "check";

const TAHAP: { kunci: Pesanan["status"]; ikon: JenisIkon }[] = [
  { kunci: "Menunggu Pembayaran", ikon: "wallet" },
  { kunci: "Diproses", ikon: "box" },
  { kunci: "Dalam Pengiriman", ikon: "truck" },
  { kunci: "Selesai", ikon: "check" },
];

function IkonTahap({ jenis }: { jenis: JenisIkon }) {
  const umum = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      {jenis === "wallet" ? (
        <g {...umum}>
          <rect x="3" y="6" width="18" height="13" rx="3" />
          <path d="M3 10h18" />
          <circle cx="16.5" cy="14.5" r="1" fill="currentColor" stroke="none" />
        </g>
      ) : null}
      {jenis === "box" ? (
        <g {...umum}>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
          <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
        </g>
      ) : null}
      {jenis === "truck" ? (
        <g {...umum}>
          <rect x="2" y="7" width="11" height="9" rx="2" />
          <path d="M13 10h4l3 3v3h-7z" />
          <circle cx="6.5" cy="18" r="1.5" />
          <circle cx="17" cy="18" r="1.5" />
        </g>
      ) : null}
      {jenis === "check" ? (
        <g {...umum}>
          <path d="M20 6L9 17l-5-5" />
        </g>
      ) : null}
    </svg>
  );
}

export function DetailPesananPage() {
  const { kode } = useParams<{ kode: string }>();
  const { tampilkan } = useToast();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [mengirim, setMengirim] = useState(false);

  const { data, loading, error, reload } = useAsync(
    () => api.get<Pesanan>(`/pesanan/${kode ?? ""}`).then((hasil) => hasil.data),
    [kode],
  );

  const terima = async () => {
    setMengirim(true);
    try {
      await api.post<null>(`/pesanan/${kode ?? ""}/terima`);
      setKonfirmasi(false);
      tampilkan("Pesanan ditandai selesai.");
      reload();
    } catch (err: unknown) {
      tampilkan(err instanceof Error ? err.message : "Gagal memperbarui pesanan.", "galat");
    } finally {
      setMengirim(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page py-8">
        <PageSkeleton jumlah={2} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-8">
        <ErrorState pesan={error ?? "Pesanan tidak ditemukan."} onRetry={reload} />
      </div>
    );
  }

  const indeks = TAHAP.findIndex((t) => t.kunci === data.status);
  const bisaTerima = data.status === "Dalam Pengiriman";

  return (
    <section className="container-page py-6">
      <Link
        to="/pesanan"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
      >
        <span aria-hidden="true">‹</span> Kembali ke pesanan saya
      </Link>

      <h1 className="mt-4 font-display text-[32px] font-extrabold tracking-tight">
        Pesanan {data.kode}
      </h1>

      <div className="mt-6 grid gap-9 lg:grid-cols-[7fr_5fr] lg:items-start">
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-[17px] font-bold">Status pengiriman</h2>

            <ol className="mt-4 flex flex-col">
              {TAHAP.map((tahap, i) => {
                const tercapai = i <= indeks;
                return (
                  <li key={tahap.kunci} className="relative flex gap-3 pb-6 last:pb-0">
                    {i < TAHAP.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-px",
                          i < indeks ? "bg-accent/40" : "bg-border",
                        )}
                      />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-10 grid size-7 shrink-0 place-items-center rounded-full border",
                        tercapai ? "border-accent/60 text-accent" : "border-border text-muted",
                      )}
                    >
                      <IkonTahap jenis={tahap.ikon} />
                    </span>
                    <span className="flex flex-col">
                      <span
                        className={cn(
                          "text-[14px] font-semibold",
                          tercapai ? "text-text" : "text-muted",
                        )}
                      >
                        {tahap.kunci}
                      </span>
                      {i === indeks && data.nomor_resi ? (
                        <span className="mt-0.5 text-[12px] text-muted">
                          Resi {data.nomor_resi} · {data.kurir}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>

            <p className="text-[11px] leading-relaxed text-muted">
              Posisi paket mengikuti API ekspedisi (belum terhubung).
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-[17px] font-bold">Produk</h2>
            <div className="mt-4 flex flex-col gap-3">
              {data.item.map((item) => (
                <div key={`${item.nama}-${item.varian ?? "x"}`} className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[13px] font-semibold text-text">
                      {item.nama}
                      {item.varian ? ` · ${item.varian}` : ""}
                    </p>
                    <p className="text-[12px] text-muted">
                      {item.qty} × {rupiah(item.harga)}
                    </p>
                  </div>
                  <p className="shrink-0 text-[13px] font-semibold text-text">
                    {rupiah(item.harga * item.qty)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-[17px] font-bold">Ringkasan</h2>

          <dl className="mt-4 flex flex-col gap-2.5 border-t border-border-soft pt-4 text-[13px]">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Tanggal</dt>
              <dd className="text-text">{tanggalPendek(data.dibuat_at)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Ekspedisi</dt>
              <dd className="text-text">{data.kurir}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Nomor resi</dt>
              <dd className="text-text">{data.nomor_resi ?? "—"}</dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="shrink-0 text-muted">Alamat</dt>
              <dd className="max-w-[62%] text-right text-text">{data.alamat}</dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between border-t border-border-soft pt-4">
            <span className="font-display text-[15px] font-bold text-text">Total</span>
            <span className="font-display text-[20px] font-extrabold text-accent">
              {rupiah(data.total)}
            </span>
          </div>

          {bisaTerima ? (
            <>
              <Button className="mt-4 w-full" onClick={() => setKonfirmasi(true)}>
                Pesanan Diterima / Selesai
              </Button>
              <p className="mt-2 text-center text-[11px] text-muted">
                Pesanan selesai otomatis 7 hari setelah resi diinput.
              </p>
            </>
          ) : null}
        </aside>
      </div>

      <Modal
        buka={konfirmasi}
        judul="Konfirmasi pesanan"
        onTutup={() => setKonfirmasi(false)}
        aksi={
          <>
            <Button variant="secondary" onClick={() => setKonfirmasi(false)}>
              Belum
            </Button>
            <Button onClick={terima} disabled={mengirim}>
              {mengirim ? "Menyimpan…" : "Ya, Pesanan Diterima"}
            </Button>
          </>
        }
      >
        Apakah Anda yakin telah menerima pesanan dengan baik?
      </Modal>
    </section>
  );
}
