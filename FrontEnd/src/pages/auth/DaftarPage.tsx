import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Checkbox, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POLA_HP = /^(\+62|0)8\d{8,11}$/;

interface GalatForm {
  nama?: string;
  email?: string;
  no_hp?: string;
  password?: string;
  alamat_lengkap?: string;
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
  const [usia, setUsia] = useState(false);
  const [galat, setGalat] = useState<GalatForm>({});
  const [mengirim, setMengirim] = useState(false);

  /** Urutan validasi mengikuti kontrak §3.2 — pesan harus persis. */
  const validasi = (): GalatForm => {
    const hasil: GalatForm = {};

    if (!usia) {
      hasil.usia = "Anda harus berusia 21 tahun ke atas untuk mendaftar.";
      return hasil;
    }
    if (!nama.trim() || !email.trim() || !noHp.trim() || !password || !alamat.trim()) {
      hasil.umum = "Data tidak lengkap atau email sudah terdaftar.";
      return hasil;
    }
    if (!POLA_EMAIL.test(email.trim())) hasil.email = "Format email tidak valid";
    if (password.length < 8) hasil.password = "Password minimal 8 karakter";
    if (!POLA_HP.test(noHp.trim())) hasil.no_hp = "Nomor HP tidak valid";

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
    <section className="container-page py-12">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <div className="flex flex-col gap-3">
          <p className="eyebrow text-accent">Daftar</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Buat akun pembeli</h1>
          <p className="text-muted">
            Akun ini dipakai untuk berbelanja, menyimpan alamat, dan melihat riwayat pesanan.
          </p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
          <Input
            label="Nama lengkap"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            autoComplete="name"
            error={galat.nama}
            required
          />
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            error={galat.email}
            placeholder="nama@email.com"
            required
          />
          <Input
            label="Nomor HP"
            type="tel"
            value={noHp}
            onChange={(e) => setNoHp(e.target.value)}
            autoComplete="tel"
            hint="Format: 08xxxxxxxxxx atau +62xxxxxxxxxx"
            error={galat.no_hp}
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            hint="Minimal 8 karakter."
            error={galat.password}
            required
          />
          <Input
            label="Alamat lengkap"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            autoComplete="street-address"
            hint="Sertakan kota dan kode pos, mis. Jalan Merdeka No. 12, Pekanbaru, 28111."
            error={galat.alamat_lengkap}
            required
          />

          <Checkbox
            label="Saya menyatakan berusia 21 tahun ke atas."
            checked={usia}
            onChange={(e) => setUsia(e.target.checked)}
            error={galat.usia}
          />

          {galat.umum ? (
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
              {galat.umum}
            </p>
          ) : null}

          <Button type="submit" disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Daftar"}
          </Button>

          <p className="text-sm text-muted">
            Sudah punya akun?{" "}
            <Link to="/masuk" className="font-semibold text-accent hover:text-accent-soft">
              Masuk
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}
