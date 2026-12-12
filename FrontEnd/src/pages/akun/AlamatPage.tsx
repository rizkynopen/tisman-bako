import { useState } from "react";
import { AkunTabs } from "@/components/layout/AkunTabs";
import { ModalAlamat } from "@/components/alamat/ModalAlamat";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { Alamat } from "@/types/models";

export function AlamatPage() {
  const { tampilkan } = useToast();
  const { data, loading, error, reload } = useAsync(
    () => api.get<Alamat[]>("/alamat").then((hasil) => hasil.data),
    [],
  );

  const [buka, setBuka] = useState(false);
  const [edit, setEdit] = useState<Alamat | null>(null);

  const daftar = data ?? [];

  const bukaTambah = () => {
    setEdit(null);
    setBuka(true);
  };

  const bukaUbah = (alamat: Alamat) => {
    setEdit(alamat);
    setBuka(true);
  };

  const hapus = async (alamat: Alamat) => {
    try {
      await api.hapus<null>(`/alamat/${alamat.id}`);
      tampilkan("Alamat dihapus.");
      reload();
    } catch (err: unknown) {
      tampilkan(err instanceof Error ? err.message : "Gagal menghapus alamat.", "galat");
    }
  };

  return (
    <section className="container-page py-6">
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Akun saya</h1>

      <div className="mt-4">
        <AkunTabs />
      </div>

      <div className="mt-5 max-w-[640px] rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-display text-[17px] font-bold">Alamat saya</h2>

        {loading ? (
          <div className="mt-4">
            <PageSkeleton jumlah={2} />
          </div>
        ) : null}

        {!loading && error ? (
          <div className="mt-4">
            <ErrorState pesan={error} onRetry={reload} />
          </div>
        ) : null}

        {!loading && !error ? (
          <div className="mt-4 flex flex-col gap-3">
            {daftar.map((alamat) => (
              <div
                key={alamat.id}
                className={cn(
                  "flex items-start justify-between gap-4 rounded-xl border p-4",
                  alamat.is_utama ? "border-accent" : "border-border",
                )}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[14px] font-bold text-text">
                      {alamat.nama_penerima}
                    </span>
                    {alamat.is_utama ? (
                      <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[10px] font-semibold text-ok">
                        Alamat Utama
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[12px] text-muted">{alamat.no_hp}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {alamat.label ? `${alamat.label}, ` : ""}
                    {alamat.alamat_lengkap}, {alamat.kota} {alamat.kode_pos}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <button
                    type="button"
                    onClick={() => bukaUbah(alamat)}
                    className="text-[13px] font-semibold text-accent hover:text-accent-soft"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => hapus(alamat)}
                    className="text-[13px] font-semibold text-danger hover:opacity-80"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={bukaTambah}
              className="flex h-11 w-full items-center justify-center rounded-full border-[1.5px] border-accent text-[13px] font-semibold text-accent transition-colors duration-[120ms] hover:bg-accent/10"
            >
              + Tambah alamat baru
            </button>
          </div>
        ) : null}
      </div>

      {buka ? (
        <ModalAlamat
          key={edit?.id ?? "baru"}
          buka={buka}
          alamat={edit}
          onTutup={() => setBuka(false)}
          onSelesai={() => {
            setBuka(false);
            reload();
          }}
        />
      ) : null}
    </section>
  );
}
