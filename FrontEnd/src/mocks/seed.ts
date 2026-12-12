import { FOTO_KATEGORI } from "@/lib/konstanta";
import type { Alamat, Kategori, Paket, Produk, Role, StatusStok } from "@/types/models";

/** Ambang D5 — hanya untuk data mock; backend tetap otoritas. */
function status(stok: number): StatusStok {
  if (stok <= 0) return "habis";
  if (stok <= 5) return "menipis";
  return "tersedia";
}

function produk(
  id: number,
  nama: string,
  kategori: Kategori,
  ukuran: string,
  harga: number,
  stok: number,
  deskripsi: string,
  varian: Produk["varian"] = [],
): Produk {
  return {
    id,
    nama,
    kategori,
    deskripsi,
    ukuran,
    harga,
    stok,
    status_stok: status(stok),
    foto: FOTO_KATEGORI[kategori],
    varian,
  };
}

/**
 * Katalog demo — nama, harga, dan jumlah per kategori mengikuti prototype
 * (22 produk: Tembakau 6 · Papir 4 · Filter 3 · Aksesori 3 · Paket 6).
 * TODO D11: data skenario sidang memakai nama lain (Tembakau Linting Klasik
 * Nusantara). Tukar di satu berkas ini bila dosen meminta data skenario.
 */
export const PRODUK: Produk[] = [
  produk(
    1,
    "Tembakau Racik Original",
    "Tembakau",
    "50g",
    45000,
    24,
    "Racikan original untuk pemakaian harian. Aroma tanah dan kayu manis yang tenang, cocok untuk peracik pemula.",
    [
      { id: 101, berat: "50g", rasa: "Original", harga: 45000, stok: 24 },
      { id: 102, berat: "100g", rasa: "Original", harga: 79000, stok: 10 },
      { id: 103, berat: "50g", rasa: "Menthol", harga: 48000, stok: 6 },
      { id: 104, berat: "100g", rasa: "Menthol", harga: 83000, stok: 4 },
    ],
  ),
  produk(
    2,
    "Tembakau Racik Menthol",
    "Tembakau",
    "50g",
    48000,
    3,
    "Sensasi dingin menthol dengan dasar tembakau ringan. Pas untuk tarikan yang lebih segar.",
    [
      { id: 201, berat: "50g", rasa: "Menthol", harga: 48000, stok: 3 },
      { id: 202, berat: "100g", rasa: "Menthol", harga: 83000, stok: 0 },
    ],
  ),
  produk(
    3,
    "Tembakau Racik Klasik",
    "Tembakau",
    "40g",
    42000,
    0,
    "Rajangan klasik dengan aroma kuat. Stok sedang kosong dan menunggu kiriman pemasok.",
  ),
  produk(
    4,
    "Tembakau Racik Virginia",
    "Tembakau",
    "50g",
    47000,
    18,
    "Tembakau Virginia dengan rasa manis alami dan pembakaran lambat.",
  ),
  produk(
    5,
    "Tembakau Racik Burley",
    "Tembakau",
    "50g",
    44000,
    30,
    "Burley kering dengan tarikan ringan, favorit untuk campuran racikan malam.",
  ),
  produk(
    6,
    "Tembakau Racik Cengkeh",
    "Tembakau",
    "50g",
    46000,
    12,
    "Campuran tembakau dan cengkeh dengan sensasi hangat di tenggorokan.",
  ),

  produk(7, "Papir Reguler", "Papir", "32 lembar", 12000, 80, "Papir tipis tanpa rasa tambahan. Isi 32 lembar per bungkus."),
  produk(8, "Papir Slim", "Papir", "50 lembar", 14000, 45, "Ukuran slim memanjang untuk lintingan rapi dengan tarikan ringan."),
  produk(9, "Papir Organik", "Papir", "32 lembar", 16000, 22, "Papir tanpa pemutih tambahan, cocok untuk peracik yang peka aroma."),
  produk(10, "Papir King Size", "Papir", "25 lembar", 12000, 0, "Ukuran king size untuk lintingan besar. Stok sedang kosong."),

  produk(11, "Filter Karbon", "Filter", "20 pcs", 15000, 60, "Filter dengan lapisan karbon aktif untuk menyaring sebagian tar."),
  produk(12, "Filter Slim 6mm", "Filter", "40 pcs", 13000, 34, "Diameter 6 mm, pas untuk papir slim."),
  produk(13, "Filter Menthol", "Filter", "20 pcs", 17000, 26, "Filter beraroma menthol untuk tarikan yang lebih dingin."),

  produk(14, "Tempat Tembakau Kulit", "Aksesori", "1 pcs", 35000, 3, "Wadah kulit dengan lapisan dalam untuk menjaga kelembapan tembakau."),
  produk(15, "Korek Gas Custom", "Aksesori", "1 pcs", 18000, 40, "Korek gas dengan semburan api stabil dan isi ulang."),
  produk(16, "Alat Linting Manual", "Aksesori", "1 pcs", 25000, 25, "Alat linting manual berbahan kuningan dengan permukaan antislip."),

  produk(17, "Paket Bundling Hemat", "Paket", "1 set", 65000, 12, "Paket hemat berisi tembakau, papir, dan filter dalam satu pembelian."),
  produk(
    18,
    "Paket Tembakau Trio",
    "Paket",
    "1 set",
    125000,
    18,
    "Tiga tembakau berbeda untuk mencoba beberapa karakter rasa sekaligus.",
  ),
  produk(19, "Paket Racik Lengkap", "Paket", "1 set", 98000, 9, "Paket lengkap untuk peracik yang ingin stok satu bulan."),
  produk(20, "Paket Alat Racik", "Paket", "1 set", 70000, 3, "Alat linting, papir, dan filter dalam satu paket siap pakai."),
  produk(21, "Paket Hadiah", "Paket", "1 kotak", 120000, 4, "Dikemas dalam kotak kayu, cocok untuk hadiah."),
  produk(22, "Paket Pemula", "Paket", "1 set", 62000, 5, "Pilihan pertama untuk yang baru mulai meracik."),
];

/** Tiga bundling unggulan untuk bagian "Rekomendasi Paket" di beranda. */
export const PAKET: Paket[] = [
  {
    id: 1,
    produk_id: 17,
    nama: "Paket Bundling Hemat",
    deskripsi: "Kombinasi paling sering dibeli.",
    harga_paket: 65000,
    foto: FOTO_KATEGORI.Paket,
    item: [
      { nama: "Tembakau Racik Original", qty: 1 },
      { nama: "Papir Reguler", qty: 1 },
      { nama: "Filter Karbon", qty: 1 },
    ],
  },
  {
    id: 2,
    produk_id: 22,
    nama: "Paket Pemula",
    deskripsi: "Untuk yang baru mulai meracik.",
    harga_paket: 62000,
    foto: FOTO_KATEGORI.Paket,
    item: [
      { nama: "Tembakau Racik Burley", qty: 1 },
      { nama: "Papir Slim", qty: 1 },
      { nama: "Filter Slim 6mm", qty: 1 },
    ],
  },
  {
    id: 3,
    produk_id: 19,
    nama: "Paket Racik Lengkap",
    deskripsi: "Stok satu bulan untuk peracik rutin.",
    harga_paket: 98000,
    foto: FOTO_KATEGORI.Paket,
    item: [
      { nama: "Tembakau Racik Premium", qty: 1 },
      { nama: "Papir Reguler", qty: 2 },
      { nama: "Filter Karbon", qty: 2 },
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
  no_hp?: string;
}

/** Akun demo — skenario (budi) + D14 (admin). */
export const AKUN: AkunMock[] = [
  {
    user_id: 1,
    nama: "Budi Santoso",
    email: "budi@gmail.com",
    password: "Pembeli123",
    role: "pembeli",
    alamat_utama: "Jalan Merdeka No. 12, Pekanbaru 28111",
    no_hp: "081234567890",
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

/** Alamat demo milik Budi (skenario: Merdeka No. 12 + Sudirman No. 45). */
export const ALAMAT: Alamat[] = [
  {
    id: 1,
    user_id: 1,
    label: null,
    nama_penerima: "Budi Santoso",
    no_hp: "081234567890",
    alamat_lengkap: "Jalan Merdeka No. 12",
    kota: "Pekanbaru",
    kode_pos: "28111",
    is_utama: true,
  },
  {
    id: 2,
    user_id: 1,
    label: "Alamat Kantor",
    nama_penerima: "Budi Santoso",
    no_hp: "081234567890",
    alamat_lengkap: "Jalan Sudirman No. 45",
    kota: "Pekanbaru",
    kode_pos: "28111",
    is_utama: false,
  },
];
