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
 * Katalog demo — 22 produk (16 barang + 6 paket), sama dengan prototype:
 * total stok 433 · stok menipis 3 · produk habis 2.
 * TODO D11: data skenario sidang memakai nama lain; tukar di berkas ini saja.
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
    "Tembakau Racik Premium",
    "Tembakau",
    "100g",
    88000,
    9,
    "Tembakau pilihan dengan rajangan halus dan kelembapan terjaga.",
  ),

  produk(7, "Papir Reguler", "Papir", "32 lembar", 12000, 80, "Papir tipis tanpa rasa tambahan. Isi 32 lembar per bungkus."),
  produk(8, "Papir Slim", "Papir", "50 lembar", 14000, 45, "Ukuran slim memanjang untuk lintingan rapi dengan tarikan ringan."),
  produk(9, "Papir Organik", "Papir", "32 lembar", 16000, 22, "Papir tanpa pemutih tambahan, cocok untuk peracik yang peka aroma."),
  produk(10, "Papir Ukuran Besar", "Papir", "25 lembar", 13000, 0, "Ukuran besar untuk lintingan panjang. Stok sedang kosong."),

  produk(11, "Filter Karbon", "Filter", "20 pcs", 15000, 60, "Filter dengan lapisan karbon aktif untuk menyaring sebagian tar."),
  produk(12, "Filter Slim 6mm", "Filter", "120 pcs", 17000, 70, "Diameter 6 mm, pas untuk papir slim. Isi 120 butir."),
  produk(13, "Filter Karbon Premium", "Filter", "20 pcs", 19000, 4, "Karbon aktif berlapis ganda dengan tarikan lebih ringan."),

  produk(14, "Alat Linting Manual", "Aksesori", "1 pcs", 25000, 25, "Alat linting manual berbahan kuningan dengan permukaan antislip."),
  produk(15, "Korek Gas Custom", "Aksesori", "1 pcs", 18000, 40, "Korek gas dengan semburan api stabil dan isi ulang."),
  produk(16, "Tempat Tembakau Kulit", "Aksesori", "1 pcs", 35000, 3, "Wadah kulit dengan lapisan dalam untuk menjaga kelembapan tembakau."),

  produk(17, "Paket Bundling Hemat", "Paket", "1 set", 65000, 12, "Paket hemat berisi tembakau, papir, dan filter dalam satu pembelian."),
  produk(18, "Paket Tembakau Trio", "Paket", "1 set", 125000, 18, "Tiga tembakau berbeda untuk mencoba beberapa karakter rasa sekaligus."),
  produk(19, "Paket Racik Lengkap", "Paket", "1 set", 98000, 9, "Paket lengkap untuk peracik yang ingin stok satu bulan."),
  produk(20, "Paket Alat Racik", "Paket", "1 set", 70000, 3, "Alat linting, papir, dan filter dalam satu paket siap pakai."),
  produk(21, "Paket Hadiah", "Paket", "1 kotak", 120000, 4, "Dikemas dalam kotak kayu, cocok untuk hadiah."),
  produk(22, "Paket Pemula", "Paket", "1 set", 62000, 5, "Pilihan pertama untuk yang baru mulai meracik."),
];

/** Enam paket seperti tabel admin: harga normal dihitung dari isi paket. */
const ASUMSI_ISI: { nama: string; items: { nama: string; qty: number }[]; harga: number; stok: number; beranda: boolean }[] = [
  {
    nama: "Paket Bundling Hemat",
    items: [
      { nama: "Tembakau Racik Original", qty: 1 },
      { nama: "Papir Reguler", qty: 1 },
      { nama: "Filter Karbon", qty: 1 },
    ],
    harga: 65000,
    stok: 24,
    beranda: true,
  },
  {
    nama: "Paket Pemula",
    items: [
      { nama: "Tembakau Racik Burley", qty: 1 },
      { nama: "Papir Slim", qty: 1 },
      { nama: "Filter Slim 6mm", qty: 1 },
    ],
    harga: 62000,
    stok: 30,
    beranda: true,
  },
  {
    nama: "Paket Racik Lengkap",
    items: [
      { nama: "Tembakau Racik Premium", qty: 1 },
      { nama: "Papir Reguler", qty: 2 },
      { nama: "Filter Karbon", qty: 2 },
    ],
    harga: 98000,
    stok: 9,
    beranda: true,
  },
  {
    nama: "Paket Hadiah",
    items: [
      { nama: "Tembakau Racik Original", qty: 1 },
      { nama: "Tembakau Racik Virginia", qty: 1 },
      { nama: "Papir Organik", qty: 1 },
      { nama: "Filter Karbon Premium", qty: 1 },
    ],
    harga: 120000,
    stok: 4,
    beranda: false,
  },
  {
    nama: "Paket Tembakau Trio",
    items: [
      { nama: "Tembakau Racik Original", qty: 1 },
      { nama: "Tembakau Racik Virginia", qty: 1 },
      { nama: "Tembakau Racik Burley", qty: 1 },
    ],
    harga: 125000,
    stok: 18,
    beranda: false,
  },
  {
    nama: "Paket Alat Racik",
    items: [
      { nama: "Alat Linting Manual", qty: 1 },
      { nama: "Korek Gas Custom", qty: 1 },
      { nama: "Tempat Tembakau Kulit", qty: 1 },
    ],
    harga: 70000,
    stok: 3,
    beranda: false,
  },
];

function hargaSatuan(nama: string): number {
  return PRODUK.find((p) => p.nama === nama)?.harga ?? 0;
}

export const PAKET: Paket[] = ASUMSI_ISI.map((isi, i) => {
  const produkPaket = PRODUK.find((p) => p.nama === isi.nama);
  return {
    id: i + 1,
    produk_id: produkPaket?.id ?? 17,
    nama: isi.nama,
    deskripsi: "Paket disusun oleh administrator.",
    harga_normal: isi.items.reduce((n, item) => n + hargaSatuan(item.nama) * item.qty, 0),
    harga_paket: isi.harga,
    stok: isi.stok,
    tampil_beranda: isi.beranda,
    foto: FOTO_KATEGORI.Paket,
    item: isi.items,
  };
});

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

/** Histori barang masuk untuk tabel inventaris & laporan. */
export interface BarangMasukMock {
  id: number;
  tanggal: string;
  produk: string;
  jumlah: number;
  pemasok: string;
}

export const BARANG_MASUK: BarangMasukMock[] = [
  { id: 1, tanggal: "2026-11-12", produk: "Tembakau Racik Virginia", jumlah: 30, pemasok: "Pemasok Contoh A" },
  { id: 2, tanggal: "2026-11-05", produk: "Papir Reguler", jumlah: 100, pemasok: "Pemasok Contoh B" },
  { id: 3, tanggal: "2026-11-03", produk: "Tembakau Racik Original", jumlah: 50, pemasok: "Pemasok Contoh A" },
];

/** Barang keluar non-penjualan (demo). */
export const BARANG_KELUAR = [
  { id: 1, tanggal: "2026-11-14", produk: "Papir Slim", jumlah: 2, alasan: "Sampel", administrator: "Administrator" },
  { id: 2, tanggal: "2026-11-08", produk: "Filter Karbon", jumlah: 5, alasan: "Kemasan rusak", administrator: "Administrator" },
];

/** Mutasi stok gabungan untuk laporan (7 baris, masuk 180, keluar 12). */
export const MUTASI = [
  { id: 1, tanggal: "2026-11-03", produk: "Tembakau Racik Original", jenis: "Masuk" as const, masuk: 50, keluar: null, keterangan: "Restock dari Pemasok Contoh A", sisa_stok: 50 },
  { id: 2, tanggal: "2026-11-05", produk: "Papir Reguler", jenis: "Masuk" as const, masuk: 100, keluar: null, keterangan: "Restock dari Pemasok Contoh B", sisa_stok: 100 },
  { id: 3, tanggal: "2026-11-07", produk: "Tembakau Racik Menthol", jenis: "Penjualan" as const, masuk: null, keluar: 3, keterangan: "Pesanan demo", sisa_stok: 6 },
  { id: 4, tanggal: "2026-11-08", produk: "Filter Karbon", jenis: "Keluar non-penjualan" as const, masuk: null, keluar: 5, keterangan: "Kemasan rusak", sisa_stok: 65 },
  { id: 5, tanggal: "2026-11-10", produk: "Tembakau Racik Original", jenis: "Penjualan" as const, masuk: null, keluar: 2, keterangan: "Pesanan TRX-2026001", sisa_stok: 48 },
  { id: 6, tanggal: "2026-11-12", produk: "Tembakau Racik Virginia", jenis: "Masuk" as const, masuk: 30, keluar: null, keterangan: "Restock dari Pemasok Contoh A", sisa_stok: 30 },
  { id: 7, tanggal: "2026-11-14", produk: "Papir Slim", jenis: "Keluar non-penjualan" as const, masuk: null, keluar: 2, keterangan: "Sampel", sisa_stok: 43 },
];

/** Omset enam bulan terakhir (data demo). */
export const OMSET = [
  { bulan: "2026-06", baris_penjualan: 4, unit_terjual: 19, omset: 579000, perubahan: null },
  { bulan: "2026-07", baris_penjualan: 4, unit_terjual: 17, omset: 660000, perubahan: 14 },
  { bulan: "2026-08", baris_penjualan: 5, unit_terjual: 28, omset: 865000, perubahan: 31 },
  { bulan: "2026-09", baris_penjualan: 4, unit_terjual: 19, omset: 629000, perubahan: -27 },
  { bulan: "2026-10", baris_penjualan: 5, unit_terjual: 23, omset: 1026000, perubahan: 63 },
  { bulan: "2026-11", baris_penjualan: 4, unit_terjual: 10, omset: 520000, perubahan: -49 },
];
