import { FOTO_PLACEHOLDER } from "@/lib/konstanta";
import type { Paket, Produk, Role, StatusStok } from "@/types/models";

/** Ambang D5 — hanya untuk data mock; backend tetap otoritas. */
function status(stok: number): StatusStok {
  if (stok <= 0) return "habis";
  if (stok <= 5) return "menipis";
  return "tersedia";
}

/**
 * Data seed — Spesifikasi-Teknis-Final §10.3 (D11–D13).
 * Harga varian eksplisit; 100 g = harga dasar, 150 g = +50%.
 * TODO D10: harga varian masih perlu diputuskan bersama dosen/tim.
 */
export const PRODUK: Produk[] = [
  {
    id: 1,
    nama: "Tembakau Linting Klasik Nusantara",
    kategori: "Tembakau",
    deskripsi:
      "Tembakau racik kering dengan aroma tanah dan kayu manis. Pilihan aman untuk peracik pemula yang mencari rasa klasik.",
    harga: 35000,
    stok: 50,
    status_stok: status(50),
    foto: FOTO_PLACEHOLDER,
    varian: [
      { id: 101, berat: "100 g", rasa: "Original", harga: 35000, stok: 20 },
      { id: 102, berat: "100 g", rasa: "Menthol", harga: 35000, stok: 15 },
      { id: 103, berat: "150 g", rasa: "Mild", harga: 52500, stok: 15 },
    ],
  },
  {
    id: 2,
    nama: "Tembakau Racik Premium Madura",
    kategori: "Tembakau",
    deskripsi:
      "Rajangan halus dari Madura dengan tingkat kelembapan terjaga. Aroma kuat, cocok untuk racikan malam.",
    harga: 45000,
    stok: 4,
    status_stok: status(4),
    foto: FOTO_PLACEHOLDER,
    varian: [
      { id: 201, berat: "100 g", rasa: "Original", harga: 45000, stok: 4 },
      { id: 202, berat: "150 g", rasa: "Mild", harga: 67500, stok: 0 },
    ],
  },
  {
    id: 3,
    nama: "Tembakau Cengkeh Racik",
    kategori: "Tembakau",
    deskripsi: "Campuran tembakau dan cengkeh dengan sensasi hangat di tenggorokan.",
    harga: 40000,
    stok: 3,
    status_stok: status(3),
    foto: FOTO_PLACEHOLDER,
    varian: [{ id: 301, berat: "100 g", rasa: "Original", harga: 40000, stok: 3 }],
  },
  {
    id: 4,
    nama: "Papir Roll Premium",
    kategori: "Papir",
    deskripsi:
      "Papir tipis tanpa rasa tambahan, pembakaran lambat dan rata. Isi 50 lembar per bungkus.",
    harga: 15000,
    stok: 120,
    status_stok: status(120),
    foto: FOTO_PLACEHOLDER,
    varian: [],
  },
  {
    id: 5,
    nama: "Papir King Size Slim",
    kategori: "Papir",
    deskripsi: "Ukuran slim memanjang untuk lintingan rapi dengan tarikan lebih ringan.",
    harga: 18000,
    stok: 0,
    status_stok: status(0),
    foto: FOTO_PLACEHOLDER,
    varian: [],
  },
  {
    id: 6,
    nama: "Filter Karbon Premium (1 pack)",
    kategori: "Filter",
    deskripsi: "Filter dengan lapisan karbon aktif untuk menyaring sebagian tar. Isi 120 butir.",
    harga: 12000,
    stok: 80,
    status_stok: status(80),
    foto: FOTO_PLACEHOLDER,
    varian: [],
  },
  {
    id: 7,
    nama: "Alat Linting Manual",
    kategori: "Aksesori",
    deskripsi: "Alat linting manual berbahan kuningan dengan permukaan antislip.",
    harga: 65000,
    stok: 12,
    status_stok: status(12),
    foto: FOTO_PLACEHOLDER,
    varian: [],
  },
  {
    id: 8,
    nama: "Kotak Simpan Aksesori",
    kategori: "Aksesori",
    deskripsi: "Kotak kayu berlapis kain untuk menyimpan tembakau, papir, dan filter.",
    harga: 55000,
    stok: 7,
    status_stok: status(7),
    foto: FOTO_PLACEHOLDER,
    varian: [],
  },
];

export const PAKET: Paket[] = [
  {
    id: 1,
    nama: "Paket Bundling Pemula Tisman Bako",
    deskripsi: "Semua yang dibutuhkan untuk mulai meracik: tembakau, papir, dan filter.",
    harga_paket: 45000,
    foto: FOTO_PLACEHOLDER,
    item: [
      { nama: "Tembakau Linting Klasik Nusantara 100 g", qty: 1 },
      { nama: "Papir Roll Premium", qty: 1 },
      { nama: "Filter Karbon Premium (1 pack)", qty: 1 },
    ],
  },
  {
    id: 2,
    nama: "Paket Bundling Lengkap Tisman Bako",
    deskripsi: "Paket lengkap 150 gram Mild dengan aksesori penyimpanan.",
    harga_paket: 95000,
    foto: FOTO_PLACEHOLDER,
    item: [
      { nama: "Tembakau Linting Klasik Nusantara 150 g Mild", qty: 1 },
      { nama: "Papir Roll Premium", qty: 2 },
      { nama: "Filter Karbon Premium (1 pack)", qty: 2 },
      { nama: "Kotak Simpan Aksesori", qty: 1 },
    ],
  },
];

export interface AkunMock {
  user_id: number;
  nama: string;
  email: string;
  username?: string;
  password: string;
  role: Role;
  alamat_utama: string | null;
}

/** Akun demo — skenario (budi) + D14 (admin). */
export const AKUN: AkunMock[] = [
  {
    user_id: 1,
    nama: "Budi Santoso",
    email: "budi@gmail.com",
    password: "Pembeli123",
    role: "pembeli",
    alamat_utama: "Jalan Merdeka No. 12, Pekanbaru, 28111",
  },
  {
    user_id: 2,
    nama: "Administrator",
    email: "admin@tismanbako.id",
    username: "admin",
    password: "Admin123",
    role: "admin",
    alamat_utama: null,
  },
];
