import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AuthCard } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";
import { Input, InputPassword } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";

type Langkah = "email" | "otp" | "password";

const LANGKAH: { kunci: Langkah; label: string }[] = [
  { kunci: "email", label: "Email" },
  { kunci: "otp", label: "OTP" },
  { kunci: "password", label: "Password baru" },
];

const JUDUL: Record<Langkah, string> = {
  email: "Lupa password",
  otp: "Masukkan kode OTP",
  password: "Password baru",
};

const KETERANGAN: Record<Langkah, string> = {
  email: "Masukkan email terdaftar. Kami akan mengirim kode OTP untuk memulihkan password.",
  otp: "Kode 6 angka dikirim ke email Anda dan berlaku 3 menit. Untuk demo, gunakan 123456.",
  password: "Buat password baru minimal 8 karakter dan berbeda dari password sebelumnya.",
};

export function LupaPage() {
  const navigate = useNavigate();
  const { tampilkan } = useToast();
  const { langkah: langkahParam } = useParams<{ langkah?: string }>();

  const langkahAwal: Langkah =
    langkahParam === "otp" ? "otp" : langkahParam === "password" ? "password" : "email";

  const [langkah, setLangkah] = useState<Langkah>(langkahAwal);
  const [email, setEmail] = useState("");
  const [kode, setKode] = useState("");
  const [token, setToken] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const indeks = LANGKAH.findIndex((l) => l.kunci === langkah);

  /* URL ikut langkah agar /lupa/otp dan /lupa/password bisa dibuka langsung. */
  useEffect(() => {
    const jalur = langkah === "email" ? "/lupa" : `/lupa/${langkah}`;
    navigate(jalur, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langkah]);

  const onKirimEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalat(null);
    setMengirim(true);
    try {
      await api.post<null>("/auth/otp/request", { email: email.trim() });
      tampilkan("Kode OTP telah dikirim. Masa berlaku 3 menit.", "info");
      setLangkah("otp");
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal mengirim kode OTP.");
    } finally {
      setMengirim(false);
    }
  };

  const onVerifikasi = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalat(null);
    setMengirim(true);
    try {
      const { data } = await api.post<{ reset_token: string }>("/auth/otp/verify", {
        email: email.trim(),
        kode,
      });
      setToken(data.reset_token);
      setLangkah("password");
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Kode OTP tidak valid.");
    } finally {
      setMengirim(false);
    }
  };

  const onSimpanPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalat(null);
    if (passwordBaru.length < 8) {
      setGalat("Password minimal 8 karakter");
      return;
    }
    if (passwordBaru !== konfirmasi) {
      setGalat("Konfirmasi password tidak sama.");
      return;
    }
    setMengirim(true);
    try {
      await api.post<null>("/auth/password/reset", {
        reset_token: token,
        password_baru: passwordBaru,
        konfirmasi,
      });
      tampilkan("Password berhasil diperbarui. Silakan masuk.");
      navigate("/masuk", { replace: true });
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal memperbarui password.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <AuthCard judul={JUDUL[langkah]}>
      <ol className="mt-4 flex items-center justify-center gap-2 text-[12px]" aria-label="Tahapan">
        {LANGKAH.map((item, i) => {
          const aktif = i === indeks;
          return (
            <li key={item.kunci} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full text-[11px] font-bold",
                  aktif ? "bg-accent text-bg" : "border border-border text-muted",
                )}
              >
                {i + 1}
              </span>
              <span className={aktif ? "font-semibold text-text" : "text-muted"}>{item.label}</span>
              {i < LANGKAH.length - 1 ? <span aria-hidden="true" className="mx-0.5 h-px w-5 bg-border" /> : null}
            </li>
          );
        })}
      </ol>

      <p className="mt-4 text-[13px] leading-relaxed text-muted">{KETERANGAN[langkah]}</p>

      {langkah === "email" ? (
        <form onSubmit={onKirimEmail} className="mt-5 flex flex-col gap-4" noValidate>
          <Input
            label="Email terdaftar"
            wajib
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          {galat ? <PesanGalat pesan={galat} /> : null}
          <Button type="submit" bentuk="kotak" ukuran="lg" className="w-full" disabled={mengirim}>
            {mengirim ? "Mengirim…" : "Kirim OTP"}
          </Button>
          <Link to="/masuk" className="text-center text-[13px] text-accent hover:text-accent-soft">
            Kembali ke login
          </Link>
        </form>
      ) : null}

      {langkah === "otp" ? (
        <form onSubmit={onVerifikasi} className="mt-5 flex flex-col gap-4" noValidate>
          <Input
            label="Kode OTP"
            wajib
            inputMode="numeric"
            maxLength={6}
            value={kode}
            onChange={(e) => setKode(e.target.value.replace(/\D/g, ""))}
          />
          {galat ? <PesanGalat pesan={galat} /> : null}
          <Button
            type="submit"
            bentuk="kotak"
            ukuran="lg"
            className="w-full"
            disabled={mengirim || kode.length !== 6}
          >
            {mengirim ? "Memeriksa…" : "Verifikasi"}
          </Button>
          <Button
            variant="ghost"
            ukuran="sm"
            onClick={() => {
              setGalat(null);
              setLangkah("email");
            }}
          >
            Kirim ulang kode
          </Button>
        </form>
      ) : null}

      {langkah === "password" ? (
        <form onSubmit={onSimpanPassword} className="mt-5 flex flex-col gap-4" noValidate>
          <InputPassword
            label="Password baru"
            wajib
            value={passwordBaru}
            onChange={(e) => setPasswordBaru(e.target.value)}
            autoComplete="new-password"
          />
          <InputPassword
            label="Konfirmasi password baru"
            wajib
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            autoComplete="new-password"
          />
          {galat ? <PesanGalat pesan={galat} /> : null}
          <Button type="submit" bentuk="kotak" ukuran="lg" className="w-full" disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Simpan password"}
          </Button>
        </form>
      ) : null}
    </AuthCard>
  );
}

function PesanGalat({ pesan }: { pesan: string }) {
  return (
    <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
      {pesan}
    </p>
  );
}
