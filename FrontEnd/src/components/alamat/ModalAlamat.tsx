import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Alamat } from "@/types/models";

interface FormAlamat {
  nama_penerima: string;
  no_hp: string;
  alamat_lengkap: string;
  kota: string;
  kode_pos: string;
}

const KOSONG: FormAlamat = {
  nama_penerima: "",
  no_hp: "",
  alamat_lengkap: "",
  kota: "",
  kode_pos: "",
};

/** Dialog tambah/ubah alamat — dipakai halaman Alamat dan Checkout (§4.11). */
export function ModalAlamat({
  buka,
  alamat,
  onTutup,
  onSelesai,
}: {
  buka: boolean;
  alamat?: Alamat | null;
  onTutup: () => void;
  onSelesai: (hasil: Alamat) => void;
}) {
  const { tampilkan } = useToast();
  const [form, setForm] = useState<FormAlamat>(
    alamat
      ? {
          nama_penerima: alamat.nama_penerima,
          no_hp: alamat.no_hp,
          alamat_lengkap: alamat.alamat_lengkap,
          kota: alamat.kota,
          kode_pos: alamat.kode_pos,
        }
      : KOSONG,
  );
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const ubah = (kunci: keyof FormAlamat, nilai: string) =>
    setForm((lama) => ({ ...lama, [kunci]: nilai }));

  const simpan = async () => {
    setGalat(null);
    if (Object.values(form).some((nilai) => !nilai.trim())) {
      setGalat("Alamat pengiriman belum lengkap.");
      return;
    }
    setMengirim(true);
    try {
      const { data } = alamat
        ? await api.patch<Alamat>(`/alamat/${alamat.id}`, form)
        : await api.post<Alamat>("/alamat", form);
      tampilkan(alamat ? "Alamat diperbarui." : "Alamat ditambahkan.");
      onSelesai(data);
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal menyimpan alamat.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <Modal
      buka={buka}
      judul={alamat ? "Ubah alamat" : "Tambah alamat baru"}
      onTutup={onTutup}
      aksi={
        <>
          <Button variant="secondary" onClick={onTutup}>
            Batal
          </Button>
          <Button onClick={simpan} disabled={mengirim}>
            {mengirim ? "Menyimpan…" : alamat ? "Simpan" : "Simpan dan terapkan"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input
          label="Nama penerima"
          wajib
          value={form.nama_penerima}
          onChange={(e) => ubah("nama_penerima", e.target.value)}
        />
        <Input label="Nomor HP" wajib value={form.no_hp} onChange={(e) => ubah("no_hp", e.target.value)} />
        <Input
          label="Jalan dan detail alamat"
          wajib
          value={form.alamat_lengkap}
          onChange={(e) => ubah("alamat_lengkap", e.target.value)}
        />
        <Input label="Kota" wajib value={form.kota} onChange={(e) => ubah("kota", e.target.value)} />
        <Input
          label="Kode pos"
          wajib
          inputMode="numeric"
          value={form.kode_pos}
          onChange={(e) => ubah("kode_pos", e.target.value)}
        />
        {galat ? (
          <p role="alert" className="rounded-lg border border-danger bg-danger-bg px-3 py-2 text-[12px] text-danger">
            {galat}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
