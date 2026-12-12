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
import { NotFoundPage, PlaceholderPage } from "@/pages/PlaceholderPage";

/* Halaman berat dimuat lazy → tidak ikut bundle awal (NFR-06). */
const AdminPage = lazy(() => import("@/pages/admin/AdminPage"));
const CheckoutPage = lazy(() => import("@/pages/checkout/CheckoutPage"));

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
          {
            path: "keranjang",
            element: (
              <PlaceholderPage
                judul="Keranjang belanja"
                ringkas="Daftar produk yang akan Anda beli, dengan stepper jumlah dan subtotal dari server."
                catatan="Dikerjakan pada Fase 3: CRUD keranjang, batas qty = stok, badge header dari server."
              />
            ),
          },
          { path: "checkout", element: <CheckoutPage /> },
          { path: "bayar/:kode", element: <CheckoutPage /> },
          {
            path: "pesanan",
            element: (
              <PlaceholderPage
                judul="Pesanan saya"
                ringkas="Riwayat pesanan beserta status, nomor resi, dan tombol konfirmasi terima."
                catatan="Dikerjakan pada Fase 5: filter status, detail pesanan, konfirmasi terima, auto-selesai 7 hari."
              />
            ),
          },
          {
            path: "pesanan/:kode",
            element: (
              <PlaceholderPage
                judul="Detail pesanan"
                ringkas="Rincian item, alamat pengiriman, kurir, dan status pembayaran."
                catatan="Dikerjakan pada Fase 5."
              />
            ),
          },
          {
            path: "profil",
            element: (
              <PlaceholderPage
                judul="Profil & alamat"
                ringkas="Ubah nama dan nomor HP, serta kelola daftar alamat pengiriman."
                catatan="Dikerjakan pada Fase 5: termasuk penolakan hapus alamat utama tunggal (R12)."
              />
            ),
          },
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
