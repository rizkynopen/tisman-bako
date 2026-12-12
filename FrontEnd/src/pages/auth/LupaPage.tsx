import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AuthCard } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";
import { Input, InputPassword } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useCountdown } from "@/hooks/useCountdown";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { sisaWaktu } from "@/lib/format";

type Langkah = "email" | "otp" | "password";

const LANGKAH: { kunci: Langkah; label: string }[] = [
  { kunci: "email", label: "Email" },
  { kunci: "otp", label: "OTP" },
  { kunci: "password", label: "Password baru" },
];

const JUDUL: Record<Langkah, string> = {
  email: "Lupa password",
  otp: "Verifikasi OTP",
  password: "Password baru",
};

const KETERANGAN: Record<Langkah, string> = {
  email: "Masukkan email terdaftar. Kami akan mengirim kode OTP untuk memulihkan password.",
  otp: "Masukkan 6 angka yang dikirim ke email Anda.",
  password: "Buat password baru minimal 8 karakter dan berbeda dari password sebelumnya.",
};

const MASA_BERLAKU_OTP = 3 * 60;

export function LupaPage() {
  const navigate = useNavigate();
  const { tampilkan } = useToast();
  const { langkah: langkahParam } = useParams<{ langkah?: string }>();

  const langkahAwal: Langkah =
    langkahParam === "otp" ? "otp" : langkahParam === "password" ? "password" : "email";

  const [langkah, setLangkah] = useState<Langkah>(langkahAwal);
  const [email, setEmail] = useState("");
  const [digit, setDigit] = useState<string[]>(Array(6).fill(""));
  const [batasOtp, setBatasOtp] = useState<string | null>(() =>
    langkahAwal === "otp" ? new Date(Date.now() + MASA_BERLAKU_OTP * 1000).toISOString() : null,
  );
  const [token, setToken] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const kotakRef = useRef<(HTMLInputElement | null)[]>([]);
  const kode = digit.join("");
  const sisa = useCountdown(batasOtp);
  const indeks = LANGKAH.findIndex((l) => l.kunci === langkah);

  /* URL ikut langkah agar /lupa/otp dan /lupa/password bisa dibuka langsung. */
  useEffect(() => {
    const jalur = langkah === "email" ? "/lupa" : `/lupa/${langkah}`;
    navigate(jalur, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langkah]);

  const mulaiOtp = () => {
    setBatasOtp(new Date(Date.now() + MASA_BERLAKU_OTP * 1000).toISOString());
    setDigit(Array(6).fill(""));
    setGalat(null);
    setLangkah("otp");
  };

  const onKirimEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalat(null);
    setMengirim(true);
    try {
      await api.post<null>("/auth/otp/request", { email: email.trim() });
      tampilkan("Kode OTP telah dikirim. Masa berlaku 3 menit.", "info");
      mulaiOtp();
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal mengirim kode OTP.");
    } finally {
      setMengirim(false);
    }
  };

  const kirimUlang = async () => {
    setGalat(null);
    setMengirim(true);
    try {
      await api.post<null>("/auth/otp/request", { email: email.trim() });
      tampilkan("Kode OTP dikirim ulang.", "info");
      mulaiOtp();
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal mengirim ulang kode.");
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

  const ubahDigit = (i: number, nilai: string) => {
    const angka = nilai.replace(/\D/g, "");
    if (!angka) {
      setDigit((lama) => lama.map((d, k) => (k === i ? "" : d)));
      return;
    }
    if (angka.length > 1) {
      const isi = angka.slice(0, 6).split("");
      setDigit(Array.from({ length: 6 }, (_, k) => isi[k] ?? ""));
      kotakRef.current[Math.min(5, isi.length - 1)]?.focus();
      return;
    }
    setDigit((lama) => lama.map((d, k) => (k === i ? angka : d)));
    if (i < 5) kotakRef.current[i + 1]?.focus();
  };

  return (
    <AuthCard judul={JUDUL[langkah]}>
      <ol className="mt-4 flex items-center justify-center gap-2 text-[12px]" aria-label="Tahapan">
        {LANGKAH.map((item, i) => {
          const aktif = i === indeks;
          const selesai = i < indeks;
          return (
            <li key={item.kunci} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full text-[11px] font-bold",
                  selesai || aktif ? "bg-accent text-on-accent" : "border border-border text-muted",
                )}
              >
                {selesai ? "✓" : i + 1}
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
          {galat ? <PesanGalat pesan={galat} /> : null}

          <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] leading-relaxed text-muted">
            Kode OTP dikirim ke {email || "email terdaftar"}. Kode demo: <span className="text-text">123456</span>{" "}
            (email belum terhubung).
          </p>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-text">
              Kode OTP <span className="text-accent">*</span>
            </span>
            <div className="flex justify-between gap-2">
              {digit.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    kotakRef.current[i] = el;
                  }}
                  value={d}
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={`Angka OTP ke-${i + 1}`}
                  onChange={(e) => ubahDigit(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !digit[i] && i > 0) kotakRef.current[i - 1]?.focus();
                  }}
                  className="h-12 w-full rounded-xl border border-border bg-field text-center text-[24px] font-bold text-text focus-visible:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                />
              ))}
            </div>
            <p className="text-[12px] text-muted">
              {sisa > 0 ? `Kode berlaku ${sisaWaktu(sisa)}` : "Kode sudah kedaluwarsa, kirim ulang."}
            </p>
          </div>

          <Button
            type="submit"
            bentuk="kotak"
            ukuran="lg"
            className="w-full"
            disabled={mengirim || kode.length !== 6 || sisa <= 0}
          >
            {mengirim ? "Memeriksa…" : "Verifikasi"}
          </Button>
          <Button type="button" variant="secondary" bentuk="kotak" className="w-full" onClick={kirimUlang} disabled={mengirim}>
            Kirim ulang OTP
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
            label="Konfirmasi password"
            wajib
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            autoComplete="new-password"
          />
          {galat ? <PesanGalat pesan={galat} /> : null}
          <Button type="submit" bentuk="kotak" ukuran="lg" className="w-full" disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Simpan"}
          </Button>
        </form>
      ) : null}
    </AuthCard>
  );
}

function PesanGalat({ pesan }: { pesan: string }) {
  return (
    <p role="alert" className="rounded-lg border border-danger bg-danger-bg px-3 py-2 text-[12px] text-danger">
      {pesan}
    </p>
  );
}
