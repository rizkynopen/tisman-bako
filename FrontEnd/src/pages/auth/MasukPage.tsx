import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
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
    <section className="container-page flex min-h-[calc(100dvh-4rem)] items-center justify-center py-12">
      <div className="grid w-full max-w-4xl gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <p className="eyebrow text-accent">Masuk</p>
            <h1 className="font-display text-4xl font-extrabold tracking-tight">Selamat datang kembali</h1>
            <p className="text-muted">Masuk untuk melanjutkan belanja atau mengelola toko.</p>
          </div>

          <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
            <Input
              label="Email atau Username"
              type="text"
              autoComplete="username"
              value={identitas}
              onChange={(e) => setIdentitas(e.target.value)}
              placeholder="nama@email.com"
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />

            {galat ? (
              <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
                {galat}
              </p>
            ) : null}

            <Button type="submit" disabled={mengirim}>
              {mengirim ? "Memeriksa…" : "Masuk"}
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <Link to="/lupa" className="text-accent hover:text-accent-soft">
                Lupa password?
              </Link>
              <p className="text-muted">
                Belum punya akun?{" "}
                <Link to="/daftar" className="font-semibold text-accent hover:text-accent-soft">
                  Daftar
                </Link>
              </p>
            </div>
          </form>
        </div>

        <Card className="flex flex-col gap-4">
          <h2 className="font-display text-lg font-bold">Akun demo</h2>
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex flex-col gap-1 rounded-xl border border-border/60 p-3">
              <dt className="font-semibold text-text">Pembeli</dt>
              <dd className="text-muted">budi@gmail.com · Pembeli123</dd>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-border/60 p-3">
              <dt className="font-semibold text-text">Administrator</dt>
              <dd className="text-muted">admin · Admin123</dd>
            </div>
          </dl>
          <p className="text-xs text-muted">
            Data ini mengikuti skenario pengujian. Password disimpan sebagai hash di backend asli, bukan teks biasa.
          </p>
        </Card>
      </div>
    </section>
  );
}
