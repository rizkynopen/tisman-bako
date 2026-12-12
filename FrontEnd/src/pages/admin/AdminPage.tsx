import { useLocation } from "react-router-dom";
import { LinkButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const SUBMENU = [
  { path: "/admin", label: "Dashboard", keterangan: "KPI penjualan, grafik, stok menipis, pesanan terbaru" },
  { path: "/admin/inventaris", label: "Inventaris", keterangan: "CRUD produk, barang masuk, barang keluar, paket bundling" },
  { path: "/admin/pesanan", label: "Kelola Pesanan", keterangan: "Filter status, detail pesanan, input nomor resi" },
  { path: "/admin/laporan", label: "Laporan", keterangan: "4 jenis laporan + ekspor .xlsx" },
];

/** Placeholder dashboard admin — dimuat lazy, hanya untuk role admin. */
export default function AdminPage() {
  const lokasi = useLocation();

  return (
    <section className="container-page py-12">
      <div className="flex flex-col gap-3">
        <p className="eyebrow text-accent">Administrator</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">
          {SUBMENU.find((s) => s.path === lokasi.pathname)?.label ?? "Dashboard"}
        </h1>
        <p className="max-w-2xl text-muted">
          Dasbor admin dikerjakan pada Fase 6–7. Halaman ini sengaja tersedia agar navigasi tidak menuju rute mati.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {SUBMENU.map((item) => (
          <Card key={item.path} className="flex flex-col gap-2">
            <h2 className="font-display text-lg font-bold">{item.label}</h2>
            <p className="text-sm text-muted">{item.keterangan}</p>
            <p className="mt-2 text-xs uppercase tracking-[0.18em] text-muted/70">Belum tersedia</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <LinkButton to="/katalog" variant="secondary">
          Lihat Katalog Publik
        </LinkButton>
      </div>

      <p className="mt-8 rounded-2xl border border-border bg-surface/60 px-5 py-4 text-sm text-muted">
        Catatan: akun administrator tidak dapat berbelanja. Endpoint pembeli akan menolak token admin dengan HTTP 403 —
        itu tugas backend, bukan sekadar menyembunyikan menu.
      </p>
    </section>
  );
}
