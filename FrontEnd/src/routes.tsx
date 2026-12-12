import { lazy } from "react";
import { createBrowserRouter } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { RequireGuest, RequireRole } from "@/components/RouteGuard";
import { BerandaPage } from "@/pages/beranda/BerandaPage";
import { KatalogPage } from "@/pages/katalog/KatalogPage";
import { ProdukDetailPage } from "@/pages/produk/ProdukDetailPage";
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
const AdminPage = lazy(() => import("@/pages/admin/AdminPage"));
const CheckoutPage = lazy(() => import("@/pages/checkout/CheckoutPage"));
const PembayaranPage = lazy(() => import("@/pages/checkout/PembayaranPage"));

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <BerandaPage /> },
      { path: "katalog", element: <KatalogPage /> },
      { path: "produk/:id", element: <ProdukDetailPage /> },

      {
        element: <RequireGuest />,
        children: [
          { path: "masuk", element: <MasukPage /> },
          { path: "daftar", element: <DaftarPage /> },
          { path: "lupa", element: <LupaPage /> },
        ],
      },

      {
        element: <RequireRole peran="pembeli" />,
        children: [
          { path: "keranjang", element: <KeranjangPage /> },
          { path: "checkout", element: <CheckoutPage /> },
          { path: "bayar/:kode", element: <PembayaranPage /> },
          { path: "pesanan", element: <PesananPage /> },
          { path: "pesanan/:kode", element: <DetailPesananPage /> },
          { path: "alamat", element: <AlamatPage /> },
          { path: "profil", element: <ProfilPage /> },
        ],
      },

      {
        element: <RequireRole peran="admin" />,
        children: [
          { path: "admin", element: <AdminPage /> },
          { path: "admin/inventaris", element: <AdminPage /> },
          { path: "admin/pesanan", element: <AdminPage /> },
          { path: "admin/laporan", element: <AdminPage /> },
        ],
      },

      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
