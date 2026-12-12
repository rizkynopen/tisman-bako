import { useState } from "react";
import { AkunTabs } from "@/components/layout/AkunTabs";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageSkeleton } from "@/components/ui/State";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { Alamat } from "@/types/models";

interface FormAlamat {
  nama_penerima: string;
  no_hp: string;
  alamat_lengkap: string;
  kota: string;
  kode_pos: string;
}

const FORM_KOSONG: FormAlamat = {
  nama_penerima: "",
  no_hp: "",
  alamat_lengkap: "",
  kota: "",
  kode_pos: "",
};

export function AlamatPage() {
  const { tampilkan } = useToast();
  const { data, loading, error, reload } = useAsync(
    () => api.get<Alamat[]>("/alamat").then((hasil) => hasil.data),
    [],
  );

  const [buka, setBuka] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormAlamat>(FORM_KOSONG);
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const daftar = data ?? [];

  const bukaTambah = () => {
    setEditId(null);
    setForm(FORM_KOSONG);
    setGalat(null);
    setBuka(true);
  };

  const bukaUbah = (alamat: Alamat) => {
    setEditId(alamat.id);
    setForm({
      nama_penerima: alamat.nama_penerima,
      no_hp: alamat.no_hp,
      alamat_lengkap: alamat.alamat_lengkap,
      kota: alamat.kota,
      kode_pos: alamat.kode_pos,
    });
    setGalat(null);
    setBuka(true);
  };

  const simpan = async () => {
    setGalat(null);
    if (Object.values(form).some((nilai) => !nilai.trim())) {
      setGalat("Alamat pengiriman belum lengkap.");
      return;
    }
    setMengirim(true);
    try {
      if (editId === null) await api.post<Alamat>("/alamat", form);
      else await api.patch<Alamat>(`/alamat/${editId}`, form);
      setBuka(false);
      tampilkan(editId === null ? "Alamat ditambahkan." : "Alamat diperbarui.");
      reload();
    } catch (err: unknown) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan alamat.");
    } finally {
      setMengirim(false);
    }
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

  const ubahField = (kunci: keyof FormAlamat, nilai: string) =>
    setForm((lama) => ({ ...lama, [kunci]: nilai }));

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

        {!loading && error ? <div className="mt-4"><ErrorState pesan={error} onRetry={reload} /></div> : null}

        {!loading && !error ? (
          <div className="mt-4 flex flex-col gap-3">
            {daftar.map((alamat) => (
              <div
                key={alamat.id}
                className={cn(
                  "flex items-start justify-between gap-4 rounded-xl border p-4",
                  alamat.is_utama ? "border-accent/50" : "border-border",
                )}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[14px] font-bold text-text">
                      {alamat.nama_penerima}
                    </span>
                    {alamat.is_utama ? (
                      <span className="rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-semibold text-ok">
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
                    className="text-[13px] font-medium text-accent hover:text-accent-soft"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => hapus(alamat)}
                    className="text-[13px] font-medium text-accent hover:text-accent-soft"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={bukaTambah}
              className="flex h-11 w-full items-center justify-center rounded-full border border-border text-[13px] font-semibold text-accent transition-colors duration-[120ms] hover:border-accent/50 hover:bg-surface-2"
            >
              + Tambah alamat baru
            </button>
          </div>
        ) : null}
      </div>

      <Modal
        buka={buka}
        judul={editId === null ? "Tambah alamat baru" : "Ubah alamat"}
        onTutup={() => setBuka(false)}
        aksi={
          <>
            <Button variant="secondary" onClick={() => setBuka(false)}>
              Batal
            </Button>
            <Button onClick={simpan} disabled={mengirim}>
              {mengirim ? "Menyimpan…" : editId === null ? "Simpan dan terapkan" : "Simpan"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Nama penerima"
            wajib
            value={form.nama_penerima}
            onChange={(e) => ubahField("nama_penerima", e.target.value)}
          />
          <Input label="Nomor HP" wajib value={form.no_hp} onChange={(e) => ubahField("no_hp", e.target.value)} />
          <Input
            label="Jalan dan detail alamat"
            wajib
            value={form.alamat_lengkap}
            onChange={(e) => ubahField("alamat_lengkap", e.target.value)}
          />
          <Input label="Kota" wajib value={form.kota} onChange={(e) => ubahField("kota", e.target.value)} />
          <Input
            label="Kode pos"
            wajib
            inputMode="numeric"
            value={form.kode_pos}
            onChange={(e) => ubahField("kode_pos", e.target.value)}
          />
          {galat ? (
            <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
              {galat}
            </p>
          ) : null}
        </div>
      </Modal>
    </section>
  );
}
