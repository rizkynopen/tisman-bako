import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AkunTabs } from "@/components/layout/AkunTabs";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { User } from "@/types/models";

export function ProfilPage() {
  const { user, perbaruiPengguna, keluar } = useAuth();
  const { tampilkan } = useToast();
  const navigate = useNavigate();

  const [nama, setNama] = useState(user?.nama ?? "");
  const [noHp, setNoHp] = useState(user?.no_hp ?? "");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const inisial = (user?.nama ?? "?").slice(0, 1).toUpperCase();

  const simpan = async () => {
    setGalat(null);
    setMengirim(true);
    try {
      const { data } = await api.patch<User>("/profil", { nama: nama.trim(), no_hp: noHp.trim() });
      perbaruiPengguna(data);
      tampilkan("Profil berhasil diperbarui.");
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal menyimpan profil.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <section className="container-page py-6">
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Akun saya</h1>

      <div className="mt-4">
        <AkunTabs />
      </div>

      <div className="mt-5 max-w-[640px] rounded-2xl border border-border bg-surface p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-accent font-display text-[16px] font-bold text-bg">
            {inisial}
          </span>
          <span className="flex flex-col">
            <span className="font-display text-[15px] font-bold text-text">{user?.nama}</span>
            <span className="text-[12px] text-muted">{user?.email}</span>
          </span>
        </div>

        <div className="mt-5 flex flex-col gap-5">
          <Input
            label="Nama lengkap"
            wajib
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            autoComplete="name"
          />
          <Input
            label="Nomor HP"
            wajib
            type="tel"
            value={noHp}
            onChange={(e) => setNoHp(e.target.value)}
            autoComplete="tel"
          />
        </div>

        {galat ? (
          <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
            {galat}
          </p>
        ) : null}

        <p className="mt-4 text-[12px] text-muted">Foto profil: JPG atau PNG, maksimal 2 MB.</p>

        <Button className="mt-3 w-full" bentuk="kotak" ukuran="lg" disabled={mengirim} onClick={simpan}>
          {mengirim ? "Menyimpan…" : "Simpan profil"}
        </Button>

        <Button
          variant="secondary"
          className="mt-2 w-full"
          bentuk="kotak"
          ukuran="lg"
          onClick={() => {
            keluar();
            tampilkan("Anda telah keluar.", "info");
            navigate("/");
          }}
        >
          Keluar dari akun
        </Button>
      </div>
    </section>
  );
}
