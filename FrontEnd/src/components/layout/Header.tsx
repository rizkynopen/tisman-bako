import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { Button, LinkButton } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

interface ItemNav {
  to: string;
  label: string;
  akhir?: boolean;
}

function tautanPeran(peran: "pembeli" | "admin" | null): ItemNav[] {
  if (peran === "admin") {
    return [
      { to: "/admin", label: "Dashboard", akhir: true },
      { to: "/admin/inventaris", label: "Inventaris" },
      { to: "/admin/paket", label: "Paket" },
      { to: "/admin/pesanan", label: "Pesanan" },
      { to: "/admin/laporan", label: "Laporan" },
    ];
  }
  const dasar: ItemNav[] = [
    { to: "/", label: "Beranda", akhir: true },
    { to: "/katalog", label: "Katalog" },
  ];
  return dasar;
}

export function Header() {
  const { user, keluar } = useAuth();
  const { jumlah } = useCart();
  const { tampilkan } = useToast();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const [buka, setBuka] = useState(false);
  const [cari, setCari] = useState("");

  useEffect(() => {
    setBuka(false);
  }, [lokasi.pathname]);

  const navigasi = tautanPeran(user?.role ?? null);
  const tampilkanCari = lokasi.pathname === "/";
  const namaDepan = user?.nama.split(" ")[0] ?? "";
  const inisial = namaDepan.slice(0, 1).toUpperCase();
  const alamatPendek = (user?.alamat_utama ?? "Alamat belum diisi").split(",")[0] ?? "";

  const kelasNav = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-full px-1 py-2 text-[13px] transition-colors duration-[120ms]",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
      isActive ? "font-semibold text-text" : "text-muted hover:text-text",
    );

  const onCari = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = cari.trim();
    navigate(q ? `/katalog?q=${encodeURIComponent(q)}` : "/katalog");
  };

  const onKeluar = () => {
    keluar();
    tampilkan("Anda telah keluar.", "info");
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-soft bg-bg">
      <div className="container-page flex h-[79px] items-center gap-5">
        <Logo />

        <nav aria-label="Navigasi utama" className="hidden items-center gap-5 md:flex">
          {navigasi.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.akhir} className={kelasNav}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        {tampilkanCari ? (
          <form onSubmit={onCari} role="search" className="hidden flex-1 lg:block">
            <label htmlFor="cari-header" className="sr-only">
              Cari produk
            </label>
            <input
              id="cari-header"
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari tembakau, papir, filter"
              className="h-10 w-full max-w-[470px] rounded-full border border-border bg-field px-4 text-[13px] text-text placeholder:text-muted/50 focus-visible:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
          </form>
        ) : null}

        <div className="ml-auto flex items-center gap-2.5">
          {user?.role === "pembeli" ? (
            <>
              <span className="hidden h-10 items-center gap-2 rounded-full border border-border pl-3 pr-4 lg:flex">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                <span className="text-[12px] text-muted">Kirim ke</span>
                <span className="max-w-[150px] truncate text-[12px] font-semibold text-text">
                  {alamatPendek}
                </span>
              </span>
              <details className="relative hidden lg:block">
                <summary
                  aria-label="Menu akun"
                  className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full pr-1 [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-accent text-[12px] font-bold text-on-accent">
                    {inisial}
                  </span>
                  <span className="text-[13px] text-muted">
                    Halo, <span className="text-text">{namaDepan}</span>
                  </span>
                </summary>
                <div className="absolute right-0 top-[46px] z-50 w-44 rounded-xl border border-border bg-surface p-1 shadow-card">
                  <Link
                    to="/profil"
                    onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}
                    className="block rounded-lg px-3 py-2 text-[13px] text-text transition-colors duration-[120ms] hover:bg-surface-2"
                  >
                    Profil Saya
                  </Link>
                  <Link
                    to="/pesanan"
                    onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}
                    className="block rounded-lg px-3 py-2 text-[13px] text-text transition-colors duration-[120ms] hover:bg-surface-2"
                  >
                    Pesanan Saya
                  </Link>
                  <button
                    type="button"
                    onClick={onKeluar}
                    className="block w-full rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-danger transition-colors duration-[120ms] hover:bg-surface-2"
                  >
                    Keluar
                  </button>
                </div>
              </details>
            </>
          ) : null}

          {user ? (
            <div className="flex items-center gap-2">
              {user.role === "pembeli" ? (
                <Link
                  to="/keranjang"
                  aria-label={`Keranjang belanja, ${jumlah} item`}
                  className="flex h-10 items-center gap-2 rounded-full border border-border px-4 text-text transition-colors duration-[120ms] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M4 5h2l2.4 9.6A2 2 0 0 0 10.3 16h7.4a2 2 0 0 0 2-1.6L21 8H7" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="10.5" cy="19.5" r="1.3" />
                    <circle cx="18" cy="19.5" r="1.3" />
                  </svg>
                  <span className="text-[13px] font-semibold tabular-nums">{jumlah}</span>
                </Link>
              ) : (
                <span className="hidden items-center gap-2 lg:flex">
                  <span className="grid size-8 place-items-center rounded-full bg-accent text-[12px] font-bold text-bg">
                    {inisial}
                  </span>
                  <span className="text-[13px] text-muted">
                    Halo, <span className="text-text">{namaDepan}</span>
                  </span>
                </span>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <LinkButton to="/masuk" variant="secondary" ukuran="sm">
                Masuk
              </LinkButton>
              <LinkButton to="/daftar" ukuran="sm">
                Daftar
              </LinkButton>
            </div>
          )}

          <button
            type="button"
            aria-expanded={buka}
            aria-controls="menu-seluler"
            aria-label={buka ? "Tutup menu" : "Buka menu"}
            onClick={() => setBuka((v) => !v)}
            className="flex size-9 items-center justify-center rounded-full border border-border text-text transition-colors duration-[120ms] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg lg:hidden"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              {buka ? (
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {buka ? (
        <div id="menu-seluler" className="border-t border-border-soft bg-bg/98 backdrop-blur lg:hidden">
          <div className="container-page flex flex-col gap-1 py-4">
            {tampilkanCari ? (
              <form onSubmit={onCari} role="search" className="mb-2">
                <label htmlFor="cari-seluler" className="sr-only">
                  Cari produk
                </label>
                <input
                  id="cari-seluler"
                  type="search"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari tembakau, papir, filter"
                  className="h-10 w-full rounded-full border border-border bg-field px-4 text-[13px] text-text placeholder:text-muted/50 focus-visible:border-accent/60 focus-visible:outline-none"
                />
              </form>
            ) : null}
            {navigasi.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.akhir} className={kelasNav}>
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border-soft pt-3">
              {user ? (
                <>
                  {user.role === "pembeli" ? (
                    <>
                      <NavLink to="/profil" className={kelasNav}>
                        Profil Saya
                      </NavLink>
                      <NavLink to="/pesanan" className={kelasNav}>
                        Pesanan Saya
                      </NavLink>
                    </>
                  ) : null}
                  <Button variant="secondary" onClick={onKeluar}>
                    Keluar ({user.nama})
                  </Button>
                </>
              ) : (
                <>
                  <LinkButton to="/masuk" variant="secondary">
                    Masuk
                  </LinkButton>
                  <LinkButton to="/daftar">Daftar</LinkButton>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
