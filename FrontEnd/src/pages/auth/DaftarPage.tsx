import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthCard } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";
import { Checkbox, Input, InputPassword } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POLA_HP = /^(\+62|0)8\d{8,11}$/;
const POLA_POS = /^\d{5}$/;

interface GalatForm {
  email?: string;
  no_hp?: string;
  password?: string;
  kode_pos?: string;
  usia?: string;
  umum?: string;
}

export function DaftarPage() {
  const navigate = useNavigate();
  const { tampilkan } = useToast();

  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [noHp, setNoHp] = useState("");
  const [password, setPassword] = useState("");
  const [alamat, setAlamat] = useState("");
  const [kota, setKota] = useState("");
  const [kodePos, setKodePos] = useState("");
  const [usia, setUsia] = useState(false);
  const [galat, setGalat] = useState<GalatForm>({});
  const [mengirim, setMengirim] = useState(false);

  /** Urutan validasi & teks mengikuti kontrak §3.2. */
  const validasi = (): GalatForm => {
    const hasil: GalatForm = {};
    if (!usia) {
      hasil.usia = "Anda harus berusia 21 tahun ke atas untuk mendaftar.";
      return hasil;
    }
    if (
      !nama.trim() ||
      !email.trim() ||
      !noHp.trim() ||
      !password ||
      !alamat.trim() ||
      !kota.trim() ||
      !kodePos.trim()
    ) {
      hasil.umum = "Data tidak lengkap atau email sudah terdaftar.";
      return hasil;
    }
    if (!POLA_EMAIL.test(email.trim())) hasil.email = "Format email tidak valid";
    if (password.length < 8) hasil.password = "Password minimal 8 karakter";
    if (!POLA_HP.test(noHp.trim())) hasil.no_hp = "Nomor HP tidak valid";
    if (!POLA_POS.test(kodePos.trim())) hasil.kode_pos = "Kode pos harus 5 digit angka.";
    return hasil;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const hasil = validasi();
    setGalat(hasil);
    if (Object.keys(hasil).length > 0) return;

    setMengirim(true);
    try {
      await api.post<null>("/auth/register", {
        nama: nama.trim(),
        email: email.trim(),
        no_hp: noHp.trim(),
        password,
        alamat_lengkap: alamat.trim(),
        kota: kota.trim(),
        kode_pos: kodePos.trim(),
        setuju_usia_21: usia,
      });
      tampilkan("Akun berhasil dibuat. Silakan masuk.");
      navigate("/masuk", { replace: true });
    } catch (error: unknown) {
      setGalat({ umum: error instanceof Error ? error.message : "Pendaftaran gagal. Coba lagi." });
    } finally {
      setMengirim(false);
    }
  };

  return (
    <AuthCard judul="Daftar akun">
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4" noValidate>
        <Input label="Nama lengkap" wajib value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" />
        <Input
          label="Email"
          wajib
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          error={galat.email}
        />
        <Input
          label="Nomor HP"
          wajib
          type="tel"
          value={noHp}
          onChange={(e) => setNoHp(e.target.value)}
          autoComplete="tel"
          error={galat.no_hp}
          hint="Format: 08xxxxxxxxxx atau +62xxxxxxxxxx"
        />
        <InputPassword
          label="Password (minimal 8 karakter)"
          wajib
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          error={galat.password}
        />
        <Input
          label="Alamat pengiriman lengkap"
          wajib
          value={alamat}
          onChange={(e) => setAlamat(e.target.value)}
          autoComplete="street-address"
          hint="Jalan, nomor rumah, RT/RW, kelurahan/kecamatan."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Kota/Kabupaten"
            wajib
            value={kota}
            onChange={(e) => setKota(e.target.value)}
            autoComplete="address-level2"
          />
          <Input
            label="Kode pos"
            wajib
            value={kodePos}
            onChange={(e) => setKodePos(e.target.value)}
            autoComplete="postal-code"
            inputMode="numeric"
            maxLength={5}
            error={galat.kode_pos}
          />
        </div>

        <Checkbox
          label="Saya berusia 21 tahun ke atas"
          checked={usia}
          onChange={(e) => setUsia(e.target.checked)}
          error={galat.usia}
        />

        {galat.umum ? (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
            {galat.umum}
          </p>
        ) : null}

        <Button type="submit" bentuk="kotak" ukuran="lg" className="mt-1 w-full" disabled={mengirim}>
          {mengirim ? "Menyimpan…" : "Daftar"}
        </Button>

        <p className="text-center text-[13px] text-muted">
          Sudah punya akun?{" "}
          <Link to="/masuk" className="font-medium text-accent hover:text-accent-soft">
            Masuk
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
