import { mockFetch } from "@/mocks/handlers";
import { KUNCI_SESI } from "@/lib/konstanta";
import type { ApiResponse, Meta } from "@/types/api";

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
const BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
const MOCK_FAIL = import.meta.env.VITE_MOCK_FAIL ?? "";

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface HasilApi<T> {
  data: T;
  meta?: Meta;
}

function baca<T>(status: number, body: unknown): HasilApi<T> {
  const hasil = body as ApiResponse<T> | null;
  if (!hasil || hasil.ok !== true) {
    const pesan =
      hasil && typeof hasil === "object" && "message" in hasil && typeof hasil.message === "string"
        ? hasil.message
        : "Terjadi kesalahan pada server.";
    throw new ApiError(pesan, status);
  }
  return hasil.meta ? { data: hasil.data, meta: hasil.meta } : { data: hasil.data };
}

function kirim<T>(method: string, path: string, body?: unknown): Promise<HasilApi<T>> {
  const jalur = `/api${path}`;

  // Uji state error: cukup jalankan dev server dengan VITE_MOCK_FAIL=beranda
  if (MOCK_FAIL && jalur.includes(MOCK_FAIL)) {
    return Promise.reject(new ApiError("Gagal terhubung ke server. Periksa koneksi Anda.", 503));
  }

  if (USE_MOCK) {
    return mockFetch(method, jalur, body).then((hasil) => baca<T>(hasil.status, hasil.body));
  }

  return fetch(`${BASE_URL}${jalur}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
    .then(async (res) => {
      const json: unknown = await res.json().catch(() => null);
      // Sesi backend tidak valid/kedaluwarsa (mis. setelah ganti database):
      // bersihkan sesi lokal lalu kembali ke halaman login, kecuali dari login itu sendiri.
      if (res.status === 401 && path !== "/auth/login" && path !== "/auth/logout") {
        try {
          localStorage.removeItem(KUNCI_SESI);
        } catch {
          /* localStorage tidak tersedia */
        }
        if (window.location.pathname !== "/masuk") {
          window.location.replace("/masuk");
        }
      }
      return baca<T>(res.status, json);
    })
    .catch((error: unknown) => {
      if (error instanceof ApiError) throw error;
      throw new ApiError("Tidak dapat menghubungi server. Coba lagi.", 0);
    });
}

export const api = {
  get: <T>(path: string) => kirim<T>("GET", path),
  post: <T>(path: string, body?: unknown) => kirim<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => kirim<T>("PATCH", path, body),
  hapus: <T>(path: string) => kirim<T>("DELETE", path),
};
