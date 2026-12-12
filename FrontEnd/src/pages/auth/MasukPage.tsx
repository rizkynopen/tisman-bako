import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthCard } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";
import { Input, InputPassword } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";

interface StateLokasi {
  dari?: string;
}

export function MasukPage() {
  const { masuk } = useAuth();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const { tampilkan } = useToast();

  const [identitas, setIdentitas] = useState("");
  const [password, setPassword] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalat(null);

    if (!identitas.trim() || !password) {
      setGalat("Email/Username atau Password tidak sesuai");
      return;
    }

    setMengirim(true);
    try {
      const pengguna = await masuk(identitas.trim(), password);
      tampilkan(`Selamat datang, ${pengguna.nama}.`);
      const dari = (lokasi.state as StateLokasi | null)?.dari;
      navigate(pengguna.role === "admin" ? "/admin" : (dari ?? "/"), { replace: true });
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal masuk. Coba lagi.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <AuthCard judul="Masuk">
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4" noValidate>
        <Input
          label="Email / Username"
          wajib
          type="text"
          autoComplete="username"
          value={identitas}
          onChange={(e) => setIdentitas(e.target.value)}
          required
        />
        <InputPassword
          label="Password"
          wajib
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {galat ? (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
            {galat}
          </p>
        ) : null}

        <Button type="submit" bentuk="kotak" ukuran="lg" className="mt-1 w-full" disabled={mengirim}>
          {mengirim ? "Memeriksa…" : "Login"}
        </Button>

        <div className="flex items-center justify-between text-[13px]">
          <Link to="/lupa" className="text-accent hover:text-accent-soft">
            Lupa password?
          </Link>
          <Link to="/daftar" className="text-accent hover:text-accent-soft">
            Daftar akun
          </Link>
        </div>

        <div className="border-t border-border-soft pt-3">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[13px] text-muted hover:text-text">
              <span aria-hidden="true" className="transition-transform group-open:rotate-90">
                ▸
              </span>
              Akun demo (untuk mencoba prototype)
            </summary>
            <dl className="mt-2 flex flex-col gap-1.5 rounded-lg border border-border/60 p-3 text-[12px] text-muted">
              <div>
                <dt className="font-semibold text-text">Pembeli</dt>
                <dd>budi@gmail.com · Pembeli123</dd>
              </div>
              <div>
                <dt className="font-semibold text-text">Administrator</dt>
                <dd>admin · Admin123</dd>
              </div>
            </dl>
          </details>
        </div>
      </form>
    </AuthCard>
  );
}
