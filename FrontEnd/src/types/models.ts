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
  /** Berat produk (gram) untuk perhitungan ongkir. */
  berat_gram?: number | null;
  /** Status aktif produk (hanya dikirim backend; data mock tidak memilikinya). */
  is_aktif?: boolean;
}

/** Produk komponen tambahan opsional (Papir/Filter) dari backend. */
export interface OpsiProduk {
  produk_id: number;
  nama: string;
  harga: number;
  stok: number;
  foto: string | null;
  kategori?: string;
}

export interface OpsiKeranjang {
  id?: number;
  produk_id: number;
  nama: string;
  harga: number;
  qty: number;
  foto?: string | null;
}

export interface ItemPaket {
  nama: string;
  qty: number;
}

/** Paket bundling dengan rincian isi (beranda & admin). */
export interface Paket {
  id: number;
  /** id produk paket di katalog — dipakai saat "+ Tambah". */
  produk_id: number;
  nama: string;
  deskripsi: string;
  /** Jumlah harga satuan seluruh isi paket. */
  harga_normal: number;
  harga_paket: number;
  stok: number;
  /** Tampil di bagian "Rekomendasi Paket" beranda. */
  tampil_beranda: boolean;
  foto: string;
  berat_gram?: number | null;
  item: ItemPaket[];
  /** Status aktif paket (hanya dikirim backend; data mock tidak memilikinya). */
  aktif?: boolean;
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
  /** Teks varian dari keranjang lama (mis. "50g · Original"). */
  varian_nama?: string | null;
  qty: number;
  opsi?: { produk_id: number; qty: number }[];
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

/** Pesanan pada panel admin (termasuk data pembeli & status pembayaran). */
export interface PesananAdmin extends Pesanan {
  status_pembayaran: string;
  nama_pembeli: string;
  email_pembeli: string;
  tanggal_resi: string | null;
}

export interface InstruksiPembayaran {
  kode: string;
  total: number;
  batas_bayar_at: string;
  status: StatusPesanan;
  qr_url?: string | null;
  mode?: "midtrans" | "manual";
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

/* ---------------- Admin ---------------- */

export interface KpiAdmin {
  total_produk: number;
  total_stok: number;
  stok_menipis: number;
  produk_habis: number;
  total_pesanan: number;
}

export interface AktivitasStok {
  tanggal: string;
  produk: string;
  jenis: "Masuk" | "Keluar non-penjualan" | "Penjualan";
  keterangan: string;
}

export interface DashboardAdmin {
  kpi: KpiAdmin;
  penjualan: { hari: string; nilai: number }[];
  stok_kategori: { nama: string; jumlah: number }[];
  stok_kritis: { id: number; nama: string; status: StatusStok; stok: number }[];
  pesanan_terbaru: { kode: string; total: number; status: StatusPesanan }[];
  aktivitas: AktivitasStok[];
}

export interface BarangMasuk {
  id: number;
  tanggal: string;
  produk: string;
  jumlah: number;
  pemasok: string;
}

export interface BarangKeluar {
  id: number;
  tanggal: string;
  produk: string;
  jumlah: number;
  alasan: string;
  administrator: string;
}

export type JenisMutasi = "Masuk" | "Penjualan" | "Keluar non-penjualan";

export interface MutasiBaris {
  id: number;
  tanggal: string;
  produk: string;
  jenis: JenisMutasi;
  masuk: number | null;
  keluar: number | null;
  keterangan: string;
  sisa_stok: number;
}

export interface RingkasanLaporan {
  masuk: number;
  keluar: number;
  jumlah_baris: number;
}

export interface LaporanMutasi {
  ringkasan: RingkasanLaporan;
  baris: MutasiBaris[];
}

export interface OmsetBulan {
  bulan: string;
  baris_penjualan: number;
  unit_terjual: number;
  omset: number;
  perubahan: number | null;
}

export interface LaporanOmset {
  total: number;
  rata_rata: number;
  tertinggi: { nilai: number; bulan: string };
  terakhir: { nilai: number; bulan: string };
  bulan: OmsetBulan[];
}
