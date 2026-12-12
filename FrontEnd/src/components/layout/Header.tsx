import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { Button, LinkButton } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/ui/Toast";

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
      { to: "/admin/pesanan", label: "Pesanan" },
      { to: "/admin/laporan", label: "Laporan" },
    ];
  }
  const dasar: ItemNav[] = [
    { to: "/", label: "Beranda", akhir: true },
    { to: "/katalog", label: "Katalog" },
  ];
  if (peran === "pembeli") {
    dasar.push({ to: "/pesanan", label: "Pesanan Saya" }, { to: "/profil", label: "Profil" });
  }
  return dasar;
}

export function Header() {
  const { user, keluar } = useAuth();
  const { jumlah } = useCart();
  const { tampilkan } = useToast();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    setBuka(false);
  }, [lokasi.pathname]);

  const navigasi = tautanPeran(user?.role ?? null);

  const kelasNav = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-full px-4 py-2 text-sm font-medium transition-colors duration-[120ms]",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
      isActive ? "bg-surface-2 text-accent" : "text-muted hover:text-text",
    );

  const onKeluar = () => {
    keluar();
    tampilkan("Anda telah keluar.", "info");
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-surface/80 backdrop-blur-xl">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {navigasi.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.akhir} className={kelasNav}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user?.role === "pembeli" ? (
            <Link
              to="/keranjang"
              aria-label={`Keranjang belanja, ${jumlah} item`}
              className="relative flex size-11 items-center justify-center rounded-full border border-border text-text transition-colors duration-[120ms] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M4 5h2l2.4 9.6A2 2 0 0 0 10.3 16h7.4a2 2 0 0 0 2-1.6L21 8H7" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="10.5" cy="19.5" r="1.3" />
                <circle cx="18" cy="19.5" r="1.3" />
              </svg>
              {jumlah > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-accent text-[10px] font-bold text-bg">
                  {jumlah}
                </span>
              ) : null}
            </Link>
          ) : null}

          {user ? (
            <div className="hidden items-center gap-3 sm:flex">
              <span className="text-sm text-muted">
                Hai, <span className="font-semibold text-text">{user.nama}</span>
              </span>
              <Button variant="ghost" onClick={onKeluar}>
                Keluar
              </Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <LinkButton to="/masuk" variant="ghost">
                Masuk
              </LinkButton>
              <LinkButton to="/daftar">Daftar</LinkButton>
            </div>
          )}

          <button
            type="button"
            aria-expanded={buka}
            aria-controls="menu-seluler"
            aria-label={buka ? "Tutup menu" : "Buka menu"}
            onClick={() => setBuka((v) => !v)}
            className="flex size-11 items-center justify-center rounded-full border border-border text-text transition-colors duration-[120ms] hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg lg:hidden"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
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
        <div id="menu-seluler" className="border-t border-border/60 bg-surface/95 backdrop-blur-xl lg:hidden">
          <nav aria-label="Navigasi seluler" className="container-page flex flex-col gap-1 py-4">
            {navigasi.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.akhir} className={kelasNav}>
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border/60 pt-4">
              {user ? (
                <Button variant="secondary" onClick={onKeluar}>
                  Keluar ({user.nama})
                </Button>
              ) : (
                <>
                  <LinkButton to="/masuk" variant="secondary">
                    Masuk
                  </LinkButton>
                  <LinkButton to="/daftar">Daftar</LinkButton>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
