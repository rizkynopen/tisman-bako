import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { PageSkeleton } from "@/components/ui/State";
import { useSmoothScroll } from "@/hooks/useSmoothScroll";

/** Elemen pertama di halaman — wajib untuk pengguna keyboard (DESIGN-SYSTEM §10). */
function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-bg"
    >
      Lewati ke konten utama
    </a>
  );
}

/**
 * Kerangka halaman: skip link, header sticky, konten, footer.
 * Halaman lazy (admin/checkout) memakai skeleton sebagai fallback Suspense —
 * bukan spinner kosong (§9 performance budget).
 */
export function Layout() {
  useSmoothScroll();

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <Header />
      <main id="main" className="flex-1">
        <Suspense
          fallback={
            <div className="container-page py-16">
              <PageSkeleton jumlah={4} />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
