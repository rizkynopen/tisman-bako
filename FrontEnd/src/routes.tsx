import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { RequireGuest, RequireRole } from "@/components/RouteGuard";
import { BerandaPage } from "@/pages/beranda/BerandaPage";
import { KatalogPage } from "@/pages/katalog/KatalogPage";
import { ProdukDetailPage } from "@/pages/produk/ProdukDetailPage";
import { PaketDetailPage } from "@/pages/paket/PaketDetailPage";
import { MasukPage } from "@/pages/auth/MasukPage";
import { DaftarPage } from "@/pages/auth/DaftarPage";
import { LupaPage } from "@/pages/auth/LupaPage";
import { KeranjangPage } from "@/pages/keranjang/KeranjangPage";
import { PesananPage } from "@/pages/pesanan/PesananPage";
import { DetailPesananPage } from "@/pages/pesanan/DetailPesananPage";
import { ProfilPage } from "@/pages/akun/ProfilPage";
import { AlamatPage } from "@/pages/akun/AlamatPage";
import { NotFoundPage } from "@/pages/PlaceholderPage";

/* Halaman berat dimuat lazy → tidak ikut bundle awal (NFR-06). */
const DashboardPage = lazy(() =>
  import("@/pages/admin/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const AdminPesananPage = lazy(() => import("@/pages/admin/AdminPesananPage"));
const CheckoutPage = lazy(() => import("@/pages/checkout/CheckoutPage"));
const PembayaranPage = lazy(() => import("@/pages/checkout/PembayaranPage"));
const InventarisPage = lazy(() => import("@/pages/admin/InventarisPage"));
const PaketAdminPage = lazy(() => import("@/pages/admin/PaketPage"));
const BarangKeluarPage = lazy(() => import("@/pages/admin/BarangKeluarPage"));
const LaporanPage = lazy(() => import("@/pages/admin/LaporanPage"));
const AdminProfilPage = lazy(() => import("@/pages/admin/AdminProfilPage"));

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <BerandaPage /> },
      { path: "katalog", element: <KatalogPage /> },
      { path: "produk/:id", element: <ProdukDetailPage /> },
      { path: "paket/:id", element: <PaketDetailPage /> },

      {
        element: <RequireGuest />,
        children: [
          { path: "masuk", element: <MasukPage /> },
          { path: "daftar", element: <DaftarPage /> },
          { path: "lupa", element: <LupaPage /> },
          { path: "lupa/:langkah", element: <LupaPage /> },
          /* Alias usulan Figma §6 */
          { path: "lupa-password", element: <Navigate to="/lupa" replace /> },
        ],
      },

      {
        element: <RequireRole peran="pembeli" />,
        children: [
          { path: "keranjang", element: <KeranjangPage /> },
          { path: "checkout", element: <CheckoutPage /> },
          { path: "beli-sekarang", element: <CheckoutPage langsung /> },
          { path: "bayar/:kode", element: <PembayaranPage /> },
          { path: "pesanan", element: <PesananPage /> },
          { path: "pesanan/:kode", element: <DetailPesananPage /> },
          { path: "alamat", element: <AlamatPage /> },
          { path: "profil", element: <ProfilPage /> },
          /* Alias sesuai usulan rute Figma §6 */
          { path: "akun", element: <Navigate to="/profil" replace /> },
        ],
      },

      { path: "*", element: <NotFoundPage /> },
    ],
  },

  /* Admin punya shell sendiri: sidebar + header ringkas, tanpa footer toko. */
  {
    path: "/admin",
    element: <RequireRole peran="admin" />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "pesanan", element: <AdminPesananPage /> },
          { path: "inventaris", element: <InventarisPage /> },
          { path: "paket", element: <PaketAdminPage /> },
          { path: "barang-keluar", element: <BarangKeluarPage /> },
          { path: "laporan", element: <LaporanPage /> },
          { path: "profil", element: <AdminProfilPage /> },
        ],
      },
    ],
  },
]);
