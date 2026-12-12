import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";

type Langkah = "email" | "otp" | "password";

const JUDUL: Record<Langkah, string> = {
  email: "Masukkan email akun Anda",
  otp: "Masukkan kode OTP",
  password: "Buat password baru",
};

export function LupaPage() {
  const navigate = useNavigate();
  const { tampilkan } = useToast();

  const [langkah, setLangkah] = useState<Langkah>("email");
  const [email, setEmail] = useState("");
  const [kode, setKode] = useState("");
  const [token, setToken] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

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
      const { data } = await api.post<{ reset_token: string }>("/auth/otp/verify", { email: email.trim(), kode });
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
    <section className="container-page py-12">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <div className="flex flex-col gap-3">
          <p className="eyebrow text-accent">Lupa password</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">{JUDUL[langkah]}</h1>
          <ol className="flex flex-wrap gap-2 text-xs" aria-label="Tahapan">
            {(["email", "otp", "password"] as const).map((l, i) => (
              <li
                key={l}
                className={
                  l === langkah
                    ? "rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-semibold text-accent"
                    : "rounded-full border border-border px-3 py-1 text-muted"
                }
              >
                {i + 1}. {l === "email" ? "Email" : l === "otp" ? "Kode OTP" : "Password baru"}
              </li>
            ))}
          </ol>
          {langkah === "otp" ? (
            <p className="text-sm text-muted">
              Kode berlaku 3 menit. Untuk demo, gunakan kode <span className="font-semibold text-text">123456</span>.
            </p>
          ) : null}
        </div>

        {langkah === "email" ? (
          <form onSubmit={onKirimEmail} className="flex flex-col gap-5" noValidate>
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="nama@email.com"
              required
            />
            {galat ? <PesanGalat pesan={galat} /> : null}
            <Button type="submit" disabled={mengirim}>
              {mengirim ? "Mengirim…" : "Kirim kode OTP"}
            </Button>
          </form>
        ) : null}

        {langkah === "otp" ? (
          <form onSubmit={onVerifikasi} className="flex flex-col gap-5" noValidate>
            <Input
              label="Kode OTP"
              inputMode="numeric"
              maxLength={6}
              value={kode}
              onChange={(e) => setKode(e.target.value.replace(/\D/g, ""))}
              hint="6 angka yang dikirim ke email Anda."
              required
            />
            {galat ? <PesanGalat pesan={galat} /> : null}
            <Button type="submit" disabled={mengirim || kode.length !== 6}>
              {mengirim ? "Memeriksa…" : "Verifikasi"}
            </Button>
            <Button
              variant="ghost"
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
          <form onSubmit={onSimpanPassword} className="flex flex-col gap-5" noValidate>
            <Input
              label="Password baru"
              type="password"
              value={passwordBaru}
              onChange={(e) => setPasswordBaru(e.target.value)}
              autoComplete="new-password"
              hint="Minimal 8 karakter dan harus berbeda dari password sebelumnya."
              required
            />
            <Input
              label="Konfirmasi password baru"
              type="password"
              value={konfirmasi}
              onChange={(e) => setKonfirmasi(e.target.value)}
              autoComplete="new-password"
              required
            />
            {galat ? <PesanGalat pesan={galat} /> : null}
            <Button type="submit" disabled={mengirim}>
              {mengirim ? "Menyimpan…" : "Simpan password"}
            </Button>
          </form>
        ) : null}

        <p className="text-sm text-muted">
          Ingat password Anda?{" "}
          <Link to="/masuk" className="font-semibold text-accent hover:text-accent-soft">
            Kembali ke Masuk
          </Link>
        </p>
      </div>
    </section>
  );
}

function PesanGalat({ pesan }: { pesan: string }) {
  return (
    <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
      {pesan}
    </p>
  );
}
