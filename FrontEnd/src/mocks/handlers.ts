import { FOTO_KATEGORI } from "@/lib/konstanta";
import { AKUN, ALAMAT, BARANG_KELUAR, BARANG_MASUK, MUTASI, OMSET, PAKET, PRODUK } from "@/mocks/seed";
import type { Meta } from "@/types/api";
import type {
  Alamat,
  BarisCheckout,
  Beranda,
  DashboardAdmin,
  InstruksiPembayaran,
  Kategori,
  Keranjang,
  Kurir,
  LaporanMutasi,
  LaporanOmset,
  Paket,
  Pesanan,
  Produk,
  RingkasanCheckout,
  Role,
  User,
} from "@/types/models";
import { KATEGORI } from "@/types/models";

/** Latensi buatan supaya skeleton & loading state benar-benar terlihat. */
const LATENCY_MS = 320;

export interface HasilMock {
  status: number;
  body: unknown;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function sukses<T>(data: T, meta?: Meta): HasilMock {
  return meta ? { status: 200, body: { ok: true, data, meta } } : { status: 200, body: { ok: true, data } };
}

function gagal(status: number, message: string): HasilMock {
  return { status, body: { ok: false, message } };
}

/** Akun bisa bertambah lewat registrasi di mode mock. */
const akun: typeof AKUN = [...AKUN];

/** Alamat milik pengguna (bisa bertambah lewat modal "Tambah alamat baru"). */
const alamatTersimpan: Alamat[] = [...ALAMAT];

/** Email yang terakhir minta OTP — untuk memeriksa "password baru ≠ password lama". */
let emailOtpTerakhir: string | null = null;

/** Pesanan demo + pesanan yang dibuat selama sesi mock berjalan. */
const pesananTersimpan: Pesanan[] = [
  {
    kode: "TRX-2026001",
    status: "Dalam Pengiriman",
    kurir: "JNE Reguler",
    ongkir: 10000,
    subtotal: 90000,
    total: 100000,
    alamat: "Jalan Merdeka No. 12, Pekanbaru",
    dibuat_at: "2026-11-10T09:00:00+07:00",
    batas_bayar_at: "2026-11-10T09:15:00+07:00",
    nomor_resi: "JNE-998123",
    item: [
      {
        nama: "Tembakau Racik Original",
        ukuran: "50g",
        varian: "50g · Original",
        harga: 45000,
        qty: 2,
        foto: "/img/kategori/tembakau.svg",
      },
    ],
  },
];
let nomorPesanan = 2;

/** Ongkir zona (D9): zona A kode pos 28111, zona B kode pos lain. */
function ongkirUntuk(kodePos: string, kurir: Kurir): number {
  const zonaA = kodePos.trim() === "28111";
  if (kurir === "J&T Reguler") return zonaA ? 10000 : 12000;
  return zonaA ? 12000 : 14000;
}

function rupiahDari(nilai: number): number {
  return Math.round(nilai);
}

/** Hitung subtotal dari daftar baris keranjang memakai harga produk/varian. */
function hitungSubtotal(baris: BarisCheckout[]): number {
  return baris.reduce((total, b) => {
    const produk = PRODUK.find((p) => p.id === b.produk_id);
    if (!produk) return total;
    const varian = b.varian_id ? produk.varian.find((v) => v.id === b.varian_id) : null;
    const harga = varian?.harga ?? produk.harga;
    return total + harga * b.qty;
  }, 0);
}

function tanpaPassword(pengguna: (typeof AKUN)[number]): User {
  return {
    user_id: pengguna.user_id,
    nama: pengguna.nama,
    email: pengguna.email,
    no_hp: pengguna.no_hp ?? null,
    role: pengguna.role,
    alamat_utama: pengguna.alamat_utama,
  };
}

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POLA_HP = /^(\+62|0)8\d{8,11}$/;

function hitungKategori(): { nama: Kategori; jumlah: number }[] {
  return KATEGORI.map((nama) => ({
    nama,
    jumlah: PRODUK.filter((p) => p.kategori === nama).length,
  }));
}

function ambilProduk(ids: number[]): Produk[] {
  return ids
    .map((id) => PRODUK.find((p) => p.id === id))
    .filter((p): p is Produk => Boolean(p));
}

/**
 * Router mock — meniru kontrak Pembagian-Kerja §3.
 * Path yang diterima sudah berbentuk "/api/...".
 */
export async function mockFetch(method: string, path: string, body?: unknown): Promise<HasilMock> {
  await sleep(LATENCY_MS);

  const url = new URL(path, "http://mock.local");
  const jalur = url.pathname.replace(/^\/api/, "");
  const muatan = (body ?? {}) as Record<string, unknown>;

  /* ---------------- Beranda ---------------- */
  if (method === "GET" && jalur === "/beranda") {
    const data: Beranda = {
      hero: {
        eyebrow: "Tembakau & perlengkapan racik",
        judul: "Racik yang pas,",
        judul_aksen: "kirim ke mana saja.",
        subjudul: "Stok real-time, bayar QRIS, pantau pengiriman sampai tiba.",
      },
      kategori: hitungKategori(),
      pilihan: ambilProduk([1, 2, 3, 7, 11]),
      paket: PAKET.filter((p) => p.tampil_beranda),
      koleksi: ambilProduk([7, 11, 8, 9, 12]),
    };
    return sukses(data);
  }

  /* ---------------- Katalog ---------------- */
  if (method === "GET" && jalur === "/produk") {
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const kategori = url.searchParams.get("kategori");
    const hargaMin = Number(url.searchParams.get("harga_min") ?? 0);
    const hargaMax = Number(url.searchParams.get("harga_max") ?? 0);
    const sort = url.searchParams.get("sort") ?? "new";
    const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
    const per = Math.max(1, Number(url.searchParams.get("per") ?? 6));

    let hasil = PRODUK.filter((p) => {
      const cocokKata =
        q.length === 0 || p.nama.toLowerCase().includes(q) || p.deskripsi.toLowerCase().includes(q);
      const cocokKategori = !kategori || p.kategori === kategori;
      const cocokMin = !hargaMin || p.harga >= hargaMin;
      const cocokMax = !hargaMax || p.harga <= hargaMax;
      return cocokKata && cocokKategori && cocokMin && cocokMax;
    });

    if (sort === "low") hasil = [...hasil].sort((a, b) => a.harga - b.harga);
    else if (sort === "high") hasil = [...hasil].sort((a, b) => b.harga - a.harga);
    else hasil = [...hasil].sort((a, b) => b.id - a.id);

    const total = hasil.length;
    const mulai = (page - 1) * per;
    return sukses(hasil.slice(mulai, mulai + per), { page, per, total });
  }

  const detailProduk = /^\/produk\/(\d+)$/.exec(jalur);
  if (method === "GET" && detailProduk) {
    const produk = PRODUK.find((p) => p.id === Number(detailProduk[1]));
    return produk ? sukses(produk) : gagal(404, "Produk tidak ditemukan.");
  }

  /* ---------------- Auth ---------------- */
  if (method === "POST" && jalur === "/auth/login") {
    const identitas = String(muatan.identitas ?? "").trim().toLowerCase();
    const password = String(muatan.password ?? "");
    const pengguna = akun.find(
      (a) =>
        (a.email.toLowerCase() === identitas || a.username?.toLowerCase() === identitas) &&
        a.password === password,
    );
    return pengguna
      ? sukses(tanpaPassword(pengguna))
      : gagal(401, "Email/Username atau Password tidak sesuai");
  }

  if (method === "POST" && jalur === "/auth/register") {
    const nama = String(muatan.nama ?? "").trim();
    const email = String(muatan.email ?? "").trim().toLowerCase();
    const noHp = String(muatan.no_hp ?? "").trim();
    const password = String(muatan.password ?? "");
    const alamat = String(muatan.alamat_lengkap ?? "").trim();

    if (muatan.setuju_usia_21 !== true) {
      return gagal(422, "Anda harus berusia 21 tahun ke atas untuk mendaftar.");
    }
    if (!nama || !email || !noHp || !password || !alamat) {
      return gagal(422, "Data tidak lengkap atau email sudah terdaftar.");
    }
    if (!POLA_EMAIL.test(email)) return gagal(422, "Format email tidak valid");
    if (password.length < 8) return gagal(422, "Password minimal 8 karakter");
    if (!POLA_HP.test(noHp)) return gagal(422, "Nomor HP tidak valid");
    if (akun.some((a) => a.email.toLowerCase() === email)) {
      return gagal(409, "Data tidak lengkap atau email sudah terdaftar.");
    }

    akun.push({
      user_id: akun.length + 1,
      nama,
      email,
      password,
      role: "pembeli" as Role,
      alamat_utama: alamat,
    });
    return { status: 200, body: { ok: true, data: null, message: "Akun berhasil dibuat. Silakan masuk." } };
  }

  if (method === "POST" && jalur === "/auth/otp/request") {
    const email = String(muatan.email ?? "").trim().toLowerCase();
    const ada = akun.some((a) => a.email.toLowerCase() === email);
    if (!ada) return gagal(404, "Email belum terdaftar.");
    emailOtpTerakhir = email;
    return { status: 200, body: { ok: true, data: null, message: "Kode OTP telah dikirim ke email Anda." } };
  }

  if (method === "POST" && jalur === "/auth/otp/verify") {
    const kode = String(muatan.kode ?? "").trim();
    if (kode !== "123456") return gagal(400, "Kode OTP salah atau telah kadaluarsa");
    return sukses({ reset_token: "mock-reset-token" });
  }

  if (method === "POST" && jalur === "/auth/password/reset") {
    const passwordBaru = String(muatan.password_baru ?? "");
    const konfirmasi = String(muatan.konfirmasi ?? "");
    if (passwordBaru !== konfirmasi) return gagal(422, "Konfirmasi password tidak sama.");
    if (passwordBaru.length < 8) return gagal(422, "Password minimal 8 karakter");
    const pengguna = akun.find((a) => a.email === emailOtpTerakhir);
    if (pengguna && pengguna.password === passwordBaru) {
      return gagal(422, "Password baru wajib berbeda dengan password sebelumnya.");
    }
    if (pengguna) pengguna.password = passwordBaru;
    return { status: 200, body: { ok: true, data: null, message: "Password berhasil diperbarui." } };
  }

  /* ---------------- Paket (publik) ---------------- */
  if (method === "GET" && jalur === "/paket") {
    return sukses(PAKET);
  }

  const detailPaket = /^\/paket\/(\d+)$/.exec(jalur);
  if (method === "GET" && detailPaket) {
    const paket = PAKET.find((p) => p.id === Number(detailPaket[1]));
    return paket ? sukses(paket) : gagal(404, "Paket tidak ditemukan.");
  }

  /* ---------------- Admin ---------------- */
  if (method === "GET" && jalur === "/admin/dashboard") {
    const barang = PRODUK.filter((p) => p.kategori !== "Paket");
    const data: DashboardAdmin = {
      kpi: {
        total_produk: barang.length,
        total_stok: barang.reduce((n, p) => n + p.stok, 0),
        stok_menipis: barang.filter((p) => p.status_stok === "menipis").length,
        produk_habis: barang.filter((p) => p.status_stok === "habis").length,
        total_pesanan: pesananTersimpan.length,
      },
      penjualan: [
        { hari: "Sen", nilai: 32 },
        { hari: "Sel", nilai: 55 },
        { hari: "Rab", nilai: 42 },
        { hari: "Kam", nilai: 75 },
        { hari: "Jum", nilai: 46 },
        { hari: "Sab", nilai: 78 },
        { hari: "Min", nilai: 68 },
      ],
      stok_kategori: KATEGORI.filter((k) => k !== "Paket").map((nama) => ({
        nama,
        jumlah: barang.filter((p) => p.kategori === nama).reduce((n, p) => n + p.stok, 0),
      })),
      stok_kritis: barang
        .filter((p) => p.stok <= 5)
        .sort((a, b) => {
          const bobot = (p: Produk) => (p.status_stok === "menipis" ? 0 : 1);
          return bobot(a) - bobot(b) || a.id - b.id;
        })
        .slice(0, 5)
        .map((p) => ({ id: p.id, nama: p.nama, status: p.status_stok, stok: p.stok })),
      pesanan_terbaru: pesananTersimpan.slice(0, 3).map((p) => ({
        kode: p.kode,
        total: p.total,
        status: p.status,
      })),
      aktivitas: [
        { tanggal: "2026-11-14", produk: "Papir Slim", jenis: "Keluar non-penjualan", keterangan: "Sampel" },
        { tanggal: "2026-11-12", produk: "Tembakau Racik Virginia", jenis: "Masuk", keterangan: "Restock dari Pemasok Contoh A" },
        { tanggal: "2026-11-10", produk: "Tembakau Racik Original", jenis: "Penjualan", keterangan: "Pesanan TRX-2026001" },
        { tanggal: "2026-11-08", produk: "Filter Karbon", jenis: "Keluar non-penjualan", keterangan: "Kemasan rusak" },
        { tanggal: "2026-11-07", produk: "Tembakau Racik Menthol", jenis: "Penjualan", keterangan: "Pesanan demo" },
      ],
    };
    return sukses(data);
  }

  if (method === "GET" && jalur === "/admin/produk") {
    return sukses(PRODUK.filter((p) => p.kategori !== "Paket"));
  }

  if (method === "POST" && jalur === "/admin/produk") {
    const nama = String(muatan.nama ?? "").trim();
    const harga = Number(muatan.harga ?? 0);
    if (!nama || harga <= 0) return gagal(422, "Nama produk dan harga wajib diisi.");

    const stokBaru = Number(muatan.stok ?? 0);
    const kategori = (muatan.kategori as Kategori) ?? "Tembakau";
    const baru: Produk = {
      id: Math.max(0, ...PRODUK.map((p) => p.id)) + 1,
      nama,
      kategori,
      deskripsi: String(muatan.deskripsi ?? ""),
      ukuran: String(muatan.ukuran ?? ""),
      harga,
      stok: stokBaru,
      status_stok: stokBaru <= 0 ? "habis" : stokBaru <= 5 ? "menipis" : "tersedia",
      foto: FOTO_KATEGORI[kategori],
      varian: [],
    };
    PRODUK.push(baru);
    return sukses(baru);
  }

  const adminProdukId = /^\/admin\/produk\/(\d+)$/.exec(jalur);
  if (adminProdukId) {
    const indeksProduk = PRODUK.findIndex((p) => p.id === Number(adminProdukId[1]));
    if (indeksProduk < 0) return gagal(404, "Produk tidak ditemukan.");

    if (method === "PATCH") {
      const lama = PRODUK[indeksProduk];
      const stokBaru = Number(muatan.stok ?? lama.stok);
      const diperbarui: Produk = {
        ...lama,
        nama: String(muatan.nama ?? lama.nama).trim(),
        kategori: (muatan.kategori as Kategori) ?? lama.kategori,
        deskripsi: String(muatan.deskripsi ?? lama.deskripsi),
        ukuran: String(muatan.ukuran ?? lama.ukuran),
        harga: Number(muatan.harga ?? lama.harga),
        stok: stokBaru,
        status_stok: stokBaru <= 0 ? "habis" : stokBaru <= 5 ? "menipis" : "tersedia",
      };
      PRODUK[indeksProduk] = diperbarui;
      return sukses(diperbarui);
    }

    if (method === "DELETE") {
      PRODUK.splice(indeksProduk, 1);
      return { status: 200, body: { ok: true, data: null, message: "Produk dihapus." } };
    }
  }

  if (method === "POST" && jalur === "/admin/barang-masuk") {
    const produk = PRODUK.find((p) => p.id === Number(muatan.produk_id));
    const qty = Number(muatan.qty ?? 0);
    const pemasok = String(muatan.pemasok ?? "").trim();
    const tanggal = String(muatan.tanggal ?? "");

    if (!produk || qty <= 0 || !pemasok || !tanggal) {
      return gagal(422, "Jumlah kuantitas barang masuk harus lebih dari 0 dan data wajib diisi");
    }

    produk.stok += qty;
    produk.status_stok = produk.stok <= 5 ? "menipis" : "tersedia";
    BARANG_MASUK.unshift({
      id: Math.max(0, ...BARANG_MASUK.map((b) => b.id)) + 1,
      tanggal,
      produk: produk.nama,
      jumlah: qty,
      pemasok,
    });
    return sukses(produk);
  }

  if (method === "POST" && jalur === "/admin/barang-keluar") {
    const produk = PRODUK.find((p) => p.id === Number(muatan.produk_id));
    const qty = Number(muatan.qty ?? 0);
    const alasan = String(muatan.alasan ?? "").trim();
    const tanggal = String(muatan.tanggal ?? "");

    if (!produk || qty <= 0 || !alasan || qty > produk.stok || !tanggal) {
      return gagal(422, "Jumlah pengeluaran melebihi stok yang tersedia atau alasan belum diisi");
    }

    produk.stok -= qty;
    produk.status_stok = produk.stok <= 0 ? "habis" : produk.stok <= 5 ? "menipis" : "tersedia";
    BARANG_KELUAR.unshift({
      id: Math.max(0, ...BARANG_KELUAR.map((b) => b.id)) + 1,
      tanggal,
      produk: produk.nama,
      jumlah: qty,
      alasan,
      administrator: "Administrator",
    });
    return sukses(produk);
  }

  if (method === "POST" && jalur === "/admin/paket") {
    const nama = String(muatan.nama ?? "").trim();
    const harga = Number(muatan.harga_paket ?? 0);
    const item = (muatan.item ?? []) as { produk_id: number; qty: number }[];
    if (!nama || harga <= 0 || item.length === 0) {
      return gagal(422, "Nama paket, isi paket, dan harga paket wajib diisi.");
    }

    const rincian = item.flatMap((i) => {
      const produk = PRODUK.find((p) => p.id === i.produk_id);
      return produk ? [{ nama: produk.nama, qty: i.qty, harga: produk.harga }] : [];
    });

    const baru: Paket = {
      id: Math.max(0, ...PAKET.map((p) => p.id)) + 1,
      produk_id: 17,
      nama,
      deskripsi: String(muatan.deskripsi ?? ""),
      harga_normal: rincian.reduce((n, r) => n + r.harga * r.qty, 0),
      harga_paket: harga,
      stok: 0,
      tampil_beranda: muatan.tampil_beranda === true,
      foto: FOTO_KATEGORI.Paket,
      item: rincian.map((r) => ({ nama: r.nama, qty: r.qty })),
    };
    PAKET.push(baru);
    return sukses(baru);
  }

  const adminPaketId = /^\/admin\/paket\/(\d+)$/.exec(jalur);
  if (method === "PATCH" && adminPaketId) {
    const indeksPaket = PAKET.findIndex((p) => p.id === Number(adminPaketId[1]));
    if (indeksPaket < 0) return gagal(404, "Paket tidak ditemukan.");

    const lama = PAKET[indeksPaket];
    const item = (muatan.item ?? []) as { produk_id: number; qty: number }[];
    const rincian = item.flatMap((i) => {
      const produk = PRODUK.find((p) => p.id === i.produk_id);
      return produk ? [{ nama: produk.nama, qty: i.qty, harga: produk.harga }] : [];
    });

    const diperbarui: Paket = {
      ...lama,
      nama: String(muatan.nama ?? lama.nama).trim(),
      deskripsi: String(muatan.deskripsi ?? lama.deskripsi),
      harga_paket: Number(muatan.harga_paket ?? lama.harga_paket),
      harga_normal: rincian.length > 0 ? rincian.reduce((n, r) => n + r.harga * r.qty, 0) : lama.harga_normal,
      tampil_beranda: muatan.tampil_beranda === true,
      item: rincian.length > 0 ? rincian.map((r) => ({ nama: r.nama, qty: r.qty })) : lama.item,
    };
    PAKET[indeksPaket] = diperbarui;
    return sukses(diperbarui);
  }

  if (method === "DELETE" && adminPaketId) {
    const indeksPaket = PAKET.findIndex((p) => p.id === Number(adminPaketId[1]));
    if (indeksPaket < 0) return gagal(404, "Paket tidak ditemukan.");
    PAKET.splice(indeksPaket, 1);
    return { status: 200, body: { ok: true, data: null, message: "Paket dihapus." } };
  }

  if (method === "GET" && jalur === "/admin/barang-masuk") {
    return sukses(BARANG_MASUK);
  }

  if (method === "GET" && jalur === "/admin/paket") {
    return sukses(PAKET);
  }

  if (method === "GET" && jalur === "/admin/barang-keluar") {
    return sukses(BARANG_KELUAR);
  }

  if (method === "GET" && jalur === "/admin/laporan") {
    const jenis = url.searchParams.get("jenis") ?? "mutasi";
    const dari = url.searchParams.get("dari");
    const sampai = url.searchParams.get("sampai");
    const kategori = url.searchParams.get("kategori");

    let baris = [...MUTASI];
    if (jenis === "masuk") baris = baris.filter((b) => b.jenis === "Masuk");
    if (jenis === "penjualan") baris = baris.filter((b) => b.jenis === "Penjualan");
    if (jenis === "keluar") baris = baris.filter((b) => b.jenis === "Keluar non-penjualan");
    if (dari) baris = baris.filter((b) => b.tanggal >= dari);
    if (sampai) baris = baris.filter((b) => b.tanggal <= sampai);
    if (kategori) {
      baris = baris.filter(
        (b) => PRODUK.find((p) => p.nama === b.produk)?.kategori === kategori,
      );
    }

    const data: LaporanMutasi = {
      ringkasan: {
        masuk: baris.reduce((n, b) => n + (b.masuk ?? 0), 0),
        keluar: baris.reduce((n, b) => n + (b.keluar ?? 0), 0),
        jumlah_baris: baris.length,
      },
      baris,
    };
    return sukses(data);
  }

  if (method === "GET" && jalur === "/admin/laporan/omset") {
    const total = OMSET.reduce((n, b) => n + b.omset, 0);
    const tertinggi = OMSET.reduce((a, b) => (b.omset > a.omset ? b : a), OMSET[0]);
    const terakhir = OMSET[OMSET.length - 1];
    const data: LaporanOmset = {
      total,
      rata_rata: Math.round(total / OMSET.length),
      tertinggi: { nilai: tertinggi.omset, bulan: tertinggi.bulan },
      terakhir: { nilai: terakhir.omset, bulan: terakhir.bulan },
      bulan: OMSET,
    };
    return sukses(data);
  }

  /* ---------------- Profil & alamat ---------------- */
  if (method === "PATCH" && jalur === "/profil") {
    const nama = String(muatan.nama ?? "").trim();
    const noHp = String(muatan.no_hp ?? "").trim();
    if (!nama) return gagal(422, "Nama wajib diisi.");
    if (noHp && !POLA_HP.test(noHp)) return gagal(422, "Nomor HP tidak valid");
    const emailAktif = String(muatan.email ?? akun[0].email).toLowerCase();
    const pengguna = akun.find((a) => a.email.toLowerCase() === emailAktif) ?? akun[0];
    pengguna.nama = nama;
    if (noHp) pengguna.no_hp = noHp;
    return sukses(tanpaPassword(pengguna));
  }

  if (method === "GET" && jalur === "/alamat") {
    return sukses(alamatTersimpan);
  }

  if (method === "POST" && jalur === "/alamat") {
    const namaPenerima = String(muatan.nama_penerima ?? "").trim();
    const noHp = String(muatan.no_hp ?? "").trim();
    const alamatLengkap = String(muatan.alamat_lengkap ?? "").trim();
    const kota = String(muatan.kota ?? "").trim();
    const kodePos = String(muatan.kode_pos ?? "").trim();

    if (!namaPenerima || !noHp || !alamatLengkap || !kota || !kodePos) {
      return gagal(422, "Data tidak lengkap atau email sudah terdaftar.");
    }
    if (!POLA_HP.test(noHp)) return gagal(422, "Nomor HP tidak valid");

    const baru: Alamat = {
      id: Math.max(0, ...alamatTersimpan.map((a) => a.id)) + 1,
      user_id: 1,
      label: (muatan.label as string | undefined) ?? null,
      nama_penerima: namaPenerima,
      no_hp: noHp,
      alamat_lengkap: alamatLengkap,
      kota,
      kode_pos: kodePos,
      is_utama: muatan.jadikan_utama === true,
    };
    if (baru.is_utama) alamatTersimpan.forEach((a) => (a.is_utama = false));
    alamatTersimpan.push(baru);
    return sukses(baru);
  }

  const alamatId = /^\/alamat\/(\d+)$/.exec(jalur);
  if (alamatId) {
    const indeksAlamat = alamatTersimpan.findIndex((a) => a.id === Number(alamatId[1]));
    if (indeksAlamat < 0) return gagal(404, "Alamat tidak ditemukan.");

    if (method === "PATCH") {
      const lama = alamatTersimpan[indeksAlamat];
      const diperbarui: Alamat = {
        ...lama,
        nama_penerima: String(muatan.nama_penerima ?? lama.nama_penerima).trim(),
        no_hp: String(muatan.no_hp ?? lama.no_hp).trim(),
        alamat_lengkap: String(muatan.alamat_lengkap ?? lama.alamat_lengkap).trim(),
        kota: String(muatan.kota ?? lama.kota).trim(),
        kode_pos: String(muatan.kode_pos ?? lama.kode_pos).trim(),
        is_utama: muatan.jadikan_utama === true ? true : lama.is_utama,
      };
      if (diperbarui.is_utama) alamatTersimpan.forEach((a) => (a.is_utama = false));
      alamatTersimpan[indeksAlamat] = diperbarui;
      return sukses(diperbarui);
    }

    if (method === "DELETE") {
      // R12: alamat utama tunggal tidak boleh dihapus.
      if (alamatTersimpan[indeksAlamat].is_utama && alamatTersimpan.length === 1) {
        return gagal(409, "Alamat utama tidak dapat dihapus tanpa alamat pengganti.");
      }
      const dihapusUtama = alamatTersimpan[indeksAlamat].is_utama;
      alamatTersimpan.splice(indeksAlamat, 1);
      if (dihapusUtama && alamatTersimpan.length > 0) alamatTersimpan[0].is_utama = true;
      return { status: 200, body: { ok: true, data: null, message: "Alamat dihapus." } };
    }
  }

  /* ---------------- Checkout & pembayaran ---------------- */
  if (method === "POST" && jalur === "/checkout/ringkasan") {
    const baris = (muatan.items ?? []) as BarisCheckout[];
    const kurir = String(muatan.kurir ?? "J&T Reguler") as Kurir;
    const kodePos = String(muatan.kode_pos ?? "28111");
    const subtotal = hitungSubtotal(baris);
    const ongkir = ongkirUntuk(kodePos, kurir);
    const data: RingkasanCheckout = { subtotal, ongkir, total: subtotal + ongkir };
    return sukses(data);
  }

  if (method === "POST" && jalur === "/checkout/pesanan") {
    const baris = (muatan.items ?? []) as BarisCheckout[];
    const kurir = String(muatan.kurir ?? "J&T Reguler") as Kurir;
    const kodePos = String(muatan.kode_pos ?? "28111");
    const alamat = String(muatan.alamat ?? "").trim();

    // Urutan validasi §3.5
    if (muatan.setuju_tnc !== true) {
      return gagal(422, "Centang syarat & ketentuan untuk melanjutkan.");
    }
    if (!alamat) return gagal(422, "Alamat pengiriman belum lengkap.");

    for (const b of baris) {
      const produk = PRODUK.find((p) => p.id === b.produk_id);
      const varian = b.varian_id ? produk?.varian.find((v) => v.id === b.varian_id) : null;
      const stok = varian?.stok ?? produk?.stok ?? 0;
      if (!produk || stok < b.qty) {
        return gagal(409, `Stok ${produk?.nama ?? "produk"} tidak mencukupi (tersisa ${stok}).`);
      }
    }

    const subtotal = hitungSubtotal(baris);
    const ongkir = ongkirUntuk(kodePos, kurir);
    const sekarang = new Date();
    nomorPesanan += 1;
    const kode = `TRX-${sekarang.getFullYear()}${String(nomorPesanan).padStart(3, "0")}`;

    const pesanan: Pesanan = {
      kode,
      status: "Menunggu Pembayaran",
      kurir,
      ongkir,
      subtotal,
      total: rupiahDari(subtotal + ongkir),
      alamat,
      dibuat_at: sekarang.toISOString(),
      batas_bayar_at: new Date(sekarang.getTime() + 15 * 60 * 1000).toISOString(),
      nomor_resi: null,
      item: baris.flatMap((b) => {
        const produk = PRODUK.find((p) => p.id === b.produk_id);
        if (!produk) return [];
        const varian = b.varian_id ? produk.varian.find((v) => v.id === b.varian_id) : null;
        return [
          {
            nama: produk.nama,
            ukuran: produk.ukuran,
            varian: varian ? `${varian.berat} · ${varian.rasa}` : null,
            harga: varian?.harga ?? produk.harga,
            qty: b.qty,
            foto: produk.foto,
          },
        ];
      }),
    };

    pesananTersimpan.push(pesanan);
    return sukses({ kode: pesanan.kode, total: pesanan.total, batas_bayar_at: pesanan.batas_bayar_at });
  }

  const pembayaran = /^\/pembayaran\/([A-Z0-9-]+)$/.exec(jalur);
  if (method === "GET" && pembayaran) {
    const pesanan = pesananTersimpan.find((p) => p.kode === pembayaran[1]);
    if (!pesanan) return gagal(404, "Pesanan tidak ditemukan.");
    const data: InstruksiPembayaran = {
      kode: pesanan.kode,
      total: pesanan.total,
      batas_bayar_at: pesanan.batas_bayar_at,
      status: pesanan.status,
    };
    return sukses(data);
  }

  const simulasi = /^\/pembayaran\/([A-Z0-9-]+)\/simulasi-lunas$/.exec(jalur);
  if (method === "POST" && simulasi) {
    const pesanan = pesananTersimpan.find((p) => p.kode === simulasi[1]);
    if (!pesanan) return gagal(404, "Pesanan tidak ditemukan.");
    pesanan.status = "Diproses";
    return { status: 200, body: { ok: true, data: null, message: "Pembayaran diterima." } };
  }

  if (method === "GET" && jalur === "/pesanan") {
    return sukses(pesananTersimpan);
  }

  const terimaPesanan = /^\/pesanan\/([A-Z0-9-]+)\/terima$/.exec(jalur);
  if (method === "POST" && terimaPesanan) {
    const pesanan = pesananTersimpan.find((p) => p.kode === terimaPesanan[1]);
    if (!pesanan) return gagal(404, "Pesanan tidak ditemukan.");
    if (pesanan.status !== "Dalam Pengiriman") {
      return gagal(409, "Pesanan belum dalam pengiriman.");
    }
    pesanan.status = "Selesai";
    return { status: 200, body: { ok: true, data: null, message: "Pesanan ditandai selesai." } };
  }

  const detailPesanan = /^\/pesanan\/([A-Z0-9-]+)$/.exec(jalur);
  if (method === "GET" && detailPesanan) {
    const pesanan = pesananTersimpan.find((p) => p.kode === detailPesanan[1]);
    return pesanan ? sukses(pesanan) : gagal(404, "Pesanan tidak ditemukan.");
  }

  /* ---------------- Keranjang (badge header) ---------------- */
  if (method === "GET" && jalur === "/keranjang") {
    const kosong: Keranjang = { item: [], subtotal: 0, total_item: 0 };
    return sukses(kosong);
  }

  return gagal(404, `Endpoint mock belum tersedia: ${method} ${jalur}`);
}
