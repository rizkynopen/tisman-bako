import { NavLink } from "react-router-dom";
import { cn } from "@/lib/cn";

const TAB = [
  { to: "/profil", label: "Profil Saya" },
  { to: "/alamat", label: "Alamat Saya" },
  { to: "/pesanan", label: "Pesanan Saya" },
];

/** Tab "Akun saya" — Profil / Alamat / Pesanan. */
export function AkunTabs() {
  return (
    <nav aria-label="Menu akun" className="flex flex-wrap gap-2">
      {TAB.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            cn(
              "flex h-10 items-center rounded-full px-4 text-[13px] font-medium transition-colors duration-[120ms]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
              isActive
                ? "bg-accent text-bg"
                : "border border-border text-text hover:border-accent/40 hover:bg-surface-2",
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
