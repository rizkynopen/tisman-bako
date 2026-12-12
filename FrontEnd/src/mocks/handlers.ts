import { AKUN, PAKET, PRODUK } from "@/mocks/seed";
import type { Meta } from "@/types/api";
import type { Beranda, Kategori, Keranjang, Produk, Role, User } from "@/types/models";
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

/** Email yang terakhir minta OTP — untuk memeriksa "password baru ≠ password lama". */
let emailOtpTerakhir: string | null = null;

function tanpaPassword(pengguna: (typeof AKUN)[number]): User {
  return {
    user_id: pengguna.user_id,
    nama: pengguna.nama,
    email: pengguna.email,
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

  /* ---------------- Keranjang (badge header) ---------------- */
  if (method === "GET" && jalur === "/keranjang") {
    const kosong: Keranjang = { item: [], subtotal: 0, total_item: 0 };
    return sukses(kosong);
  }

  return gagal(404, `Endpoint mock belum tersedia: ${method} ${jalur}`);
}
