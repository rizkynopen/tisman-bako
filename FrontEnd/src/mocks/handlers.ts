import { AKUN, ALAMAT, PAKET, PRODUK } from "@/mocks/seed";
import type { Meta } from "@/types/api";
import type {
  Alamat,
  BarisCheckout,
  Beranda,
  InstruksiPembayaran,
  Kategori,
  Keranjang,
  Kurir,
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
  {
    kode: "TRX-2026003",
    status: "Menunggu Pembayaran",
    kurir: "J&T Reguler",
    ongkir: 10000,
    subtotal: 102000,
    total: 112000,
    alamat: "Jalan Merdeka No. 12, Pekanbaru 28111",
    dibuat_at: new Date().toISOString(),
    batas_bayar_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    nomor_resi: null,
    item: [
      {
        nama: "Tembakau Racik Original",
        ukuran: "50g",
        varian: "50g · Original",
        harga: 45000,
        qty: 2,
        foto: "/img/kategori/tembakau.svg",
      },
      {
        nama: "Papir Reguler",
        ukuran: "32 lembar",
        varian: null,
        harga: 12000,
        qty: 1,
        foto: "/img/kategori/papir.svg",
      },
    ],
  },
];
let nomorPesanan = 3;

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
      paket: PAKET,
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

  /* ---------------- Profil & alamat ---------------- */
  if (method === "PATCH" && jalur === "/profil") {
    const nama = String(muatan.nama ?? "").trim();
    const noHp = String(muatan.no_hp ?? "").trim();
    if (!nama || !noHp) return gagal(422, "Nama dan nomor HP wajib diisi.");
    if (!POLA_HP.test(noHp)) return gagal(422, "Nomor HP tidak valid");
    const pengguna = akun[0];
    pengguna.nama = nama;
    pengguna.no_hp = noHp;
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
