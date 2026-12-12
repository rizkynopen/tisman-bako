import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { tanggalPendek } from "@/lib/format";
import type { DashboardAdmin, User } from "@/types/models";

export default function AdminProfilPage() {
  const { user, perbaruiPengguna } = useAuth();
  const { tampilkan } = useToast();
  const [nama, setNama] = useState(user?.nama ?? "Administrator");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const dashboard = useAsync(() => api.get<DashboardAdmin>("/admin/dashboard").then((h) => h.data), []);

  const simpan = async () => {
    setGalat(null);
    setMengirim(true);
    try {
      const { data } = await api.patch<User>("/profil", { nama: nama.trim() });
      perbaruiPengguna(data);
      tampilkan("Nama tampilan diperbarui.");
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal menyimpan perubahan.");
    } finally {
      setMengirim(false);
    }
  };

  const inisial = (user?.nama ?? "A").slice(0, 1).toUpperCase();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[26px] font-extrabold tracking-tight">Profil Administrator</h1>
        <p className="mt-1 text-[13px] text-muted">Informasi akun dan aktivitas.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <div className="flex items-center gap-4">
            <span className="grid size-16 place-items-center rounded-full bg-accent font-display text-[22px] font-extrabold text-bg">
              {inisial}
            </span>
            <div>
              <p className="font-display text-[17px] font-bold text-text">{user?.nama}</p>
              <p className="mt-0.5 text-[12px] text-muted">Username: admin · Role: Administrator</p>
            </div>
          </div>

          <div className="mt-5">
            <Input label="Nama tampilan" value={nama} onChange={(e) => setNama(e.target.value)} />
          </div>

          {galat ? (
            <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
              {galat}
            </p>
          ) : null}

          <Button className="mt-4 w-full" bentuk="kotak" ukuran="lg" onClick={simpan} disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Simpan perubahan"}
          </Button>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-[17px] font-bold">Aktivitas terakhir</h2>

          {dashboard.loading ? <div className="mt-4"><PageSkeleton jumlah={2} /></div> : null}
          {!dashboard.loading && dashboard.error ? (
            <div className="mt-4">
              <ErrorState pesan={dashboard.error} onRetry={dashboard.reload} />
            </div>
          ) : null}

          {!dashboard.loading && !dashboard.error && dashboard.data ? (
            <ul className="mt-4 flex flex-col">
              {dashboard.data.aktivitas.slice(0, 4).map((baris) => (
                <li
                  key={`${baris.tanggal}-${baris.produk}`}
                  className="flex items-center justify-between gap-4 border-b border-border-soft py-3 last:border-b-0"
                >
                  <span className="text-[13px] text-text">
                    {baris.jenis}: {baris.produk}
                  </span>
                  <span className="shrink-0 text-[12px] text-muted">{tanggalPendek(baris.tanggal)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </div>
  );
}
