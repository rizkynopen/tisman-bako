import { Navigate, Outlet, useLocation } from "react-router-dom";
import { LinkButton } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import type { Role } from "@/types/models";

/**
 * Guard peran — Spec §4. Backend tetap wajib menolak (bukan hanya menu disembunyikan),
 * tetapi frontend pun tidak boleh menampilkan halaman yang bukan haknya.
 */
export function RequireRole({ peran }: { peran: Role }) {
  const { user } = useAuth();
  const lokasi = useLocation();

  if (!user) {
    return <Navigate to="/masuk" replace state={{ dari: `${lokasi.pathname}${lokasi.search}` }} />;
  }

  if (user.role !== peran) {
    return <AksesDitolak peran={user.role} />;
  }

  return <Outlet />;
}

/** Halaman login/daftar: pengguna yang sudah masuk tidak perlu melihatnya lagi. */
export function RequireGuest() {
  const { user } = useAuth();
  if (user) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/"} replace />;
  }
  return <Outlet />;
}

function AksesDitolak({ peran }: { peran: Role }) {
  return (
    <section className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-5 py-16 text-center">
      <p className="eyebrow text-danger">Akses ditolak</p>
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Halaman ini bukan untuk akun Anda</h1>
      <p className="max-w-lg text-muted">
        Anda masuk sebagai <span className="font-semibold text-text">{peran}</span>. Akun administrator tidak dapat
        berbelanja, dan akun pembeli tidak dapat membuka dashboard admin.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {peran === "admin" ? (
          <LinkButton to="/admin">Ke Dashboard Admin</LinkButton>
        ) : (
          <LinkButton to="/">Ke Beranda</LinkButton>
        )}
        <LinkButton to="/katalog" variant="secondary">
          Lihat Katalog
        </LinkButton>
      </div>
    </section>
  );
}
