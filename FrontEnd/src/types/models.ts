export type Role = "pembeli" | "admin";

export type Kategori = "Tembakau" | "Papir" | "Filter" | "Aksesori" | "Paket";

export const KATEGORI: readonly Kategori[] = [
  "Tembakau",
  "Papir",
  "Filter",
  "Aksesori",
  "Paket",
];

export type StatusStok = "tersedia" | "menipis" | "habis";

export interface Varian {
  id: number;
  berat: string;
  rasa: string;
  harga: number;
  stok: number;
}

export interface Produk {
  id: number;
  nama: string;
  kategori: Kategori;
  deskripsi: string;
  /** Satuan tampil di kartu, mis. "50g", "32 lembar", "1 set" */
  ukuran: string;
  harga: number;
  stok: number;
  status_stok: StatusStok;
  foto: string;
  varian: Varian[];
}

export interface ItemPaket {
  nama: string;
  qty: number;
}

/** Paket bundling dengan rincian isi (tampil di beranda). */
export interface Paket {
  id: number;
  /** id produk paket di katalog — dipakai saat "+ Tambah". */
  produk_id: number;
  nama: string;
  deskripsi: string;
  harga_paket: number;
  foto: string;
  item: ItemPaket[];
}

export interface KategoriRingkas {
  nama: Kategori;
  jumlah: number;
}

export interface Hero {
  eyebrow: string;
  judul: string;
  /** Baris kedua judul, diberi warna aksen */
  judul_aksen: string;
  subjudul: string;
}

export interface Beranda {
  hero: Hero;
  kategori: KategoriRingkas[];
  pilihan: Produk[];
  paket: Paket[];
  koleksi: Produk[];
}

export interface User {
  user_id: number;
  nama: string;
  email: string;
  no_hp: string | null;
  role: Role;
  alamat_utama: string | null;
}

export interface ItemKeranjang {
  id: number;
  produk_id: number;
  nama: string;
  varian: string | null;
  harga: number;
  qty: number;
  foto: string;
}

export interface Keranjang {
  item: ItemKeranjang[];
  subtotal: number;
  total_item: number;
}

/* ---------------- Checkout & pesanan ---------------- */

export type Kurir = "J&T Reguler" | "JNE Reguler";

export type StatusPesanan =
  | "Menunggu Pembayaran"
  | "Diproses"
  | "Dalam Pengiriman"
  | "Selesai"
  | "Dibatalkan";

export interface BarisCheckout {
  produk_id: number;
  varian_id: number | null;
  qty: number;
}

export interface RingkasanCheckout {
  subtotal: number;
  ongkir: number;
  total: number;
}

export interface ItemPesanan {
  nama: string;
  ukuran: string;
  varian: string | null;
  harga: number;
  qty: number;
  foto: string;
}

export interface Pesanan {
  kode: string;
  status: StatusPesanan;
  kurir: Kurir;
  ongkir: number;
  subtotal: number;
  total: number;
  alamat: string;
  dibuat_at: string;
  batas_bayar_at: string;
  nomor_resi: string | null;
  item: ItemPesanan[];
}

export interface InstruksiPembayaran {
  kode: string;
  total: number;
  batas_bayar_at: string;
  status: StatusPesanan;
}

export interface Alamat {
  id: number;
  user_id: number;
  label: string | null;
  nama_penerima: string;
  no_hp: string;
  alamat_lengkap: string;
  kota: string;
  kode_pos: string;
  is_utama: boolean;
}
