import { Suspense } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { PageSkeleton } from "@/components/ui/State";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";

type Ikon = "grid" | "box" | "bag" | "keluar" | "file" | "pesan";

const MENU: { to: string; label: string; akhir?: boolean; ikon: Ikon }[] = [
  { to: "/admin", label: "Dashboard", akhir: true, ikon: "grid" },
  { to: "/admin/pesanan", label: "Kelola Pesanan", ikon: "pesan" },
  { to: "/admin/inventaris", label: "Inventaris Produk", ikon: "box" },
  { to: "/admin/paket", label: "Paket / Bundling", ikon: "bag" },
  { to: "/admin/barang-keluar", label: "Barang Keluar Non-Penjualan", ikon: "keluar" },
  { to: "/admin/laporan", label: "Laporan Produk", ikon: "file" },
];

function IkonMenu({ jenis }: { jenis: Ikon }) {
  const umum = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0">
      {jenis === "grid" ? (
        <g {...umum}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </g>
      ) : null}
      {jenis === "box" ? (
        <g {...umum}>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
          <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
        </g>
      ) : null}
      {jenis === "bag" ? (
        <g {...umum}>
          <path d="M6 8h12l-1 12H7L6 8z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </g>
      ) : null}
      {jenis === "keluar" ? (
        <g {...umum}>
          <path d="M12 3v11M8 10l4 4 4-4" />
          <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        </g>
      ) : null}
      {jenis === "file" ? (
        <g {...umum}>
          <path d="M7 3h7l4 4v14H7z" />
          <path d="M14 3v4h4M10 13h6M10 17h6" />
        </g>
      ) : null}
      {jenis === "pesan" ? (
        <g {...umum}>
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M9 9h6M9 13h6M9 17h4" />
        </g>
      ) : null}
    </svg>
  );
}

/** Shell admin: header ringkas + sidebar menu, tanpa footer toko. */
export function AdminLayout() {
  const { user, keluar } = useAuth();
  const navigate = useNavigate();
  const inisial = (user?.nama ?? "A").slice(0, 1).toUpperCase();

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="border-b border-border-soft bg-bg">
        <div className="container-admin flex h-[79px] items-center justify-between gap-4">
          <Logo />

          <div className="flex items-center gap-3">
            <Link to="/admin/profil" className="hidden items-center gap-2 sm:flex" aria-label="Buka profil administrator">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-[12px] font-bold text-bg">
                {inisial}
              </span>
              <span className="text-[13px] text-text">{user?.nama ?? "Administrator"}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                keluar();
                navigate("/masuk");
              }}
              className="flex h-9 items-center rounded-full border border-border px-4 text-[13px] font-medium text-text transition-colors duration-[120ms] hover:border-accent/50 hover:bg-surface-2"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="container-admin flex flex-1 items-start gap-5 py-6">
        <aside className="hidden w-[260px] shrink-0 rounded-2xl border border-border bg-surface p-3 md:block">
          <nav aria-label="Menu admin" className="flex flex-col gap-1">
            {MENU.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.akhir}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors duration-[120ms]",
                    isActive
                      ? "bg-surface-2 font-semibold text-accent"
                      : "text-muted hover:bg-surface-2 hover:text-text",
                  )
                }
              >
                <IkonMenu jenis={item.ikon} />
                <span className="leading-snug">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <main id="main" className="min-w-0 flex-1">
          <Suspense fallback={<PageSkeleton jumlah={4} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
