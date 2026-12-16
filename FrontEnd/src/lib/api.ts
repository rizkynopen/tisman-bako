import { KUNCI_SESI } from "@/lib/konstanta";
import type { ApiResponse, Meta } from "@/types/api";

const BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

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

function sesiKedaluwarsa(path: string): void {
  if (path === "/auth/login" || path === "/auth/logout") return;
  try {
    localStorage.removeItem(KUNCI_SESI);
  } catch {
    /* localStorage tidak tersedia */
  }
  if (window.location.pathname !== "/masuk") {
    window.location.replace("/masuk");
  }
}

function kirim<T>(method: string, path: string, body?: unknown): Promise<HasilApi<T>> {
  const jalur = `/api${path}`;
  return fetch(`${BASE_URL}${jalur}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
    .then(async (res) => {
      const json: unknown = await res.json().catch(() => null);
      if (res.status === 401) sesiKedaluwarsa(path);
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

/** Unduh berkas biner (mis. laporan .xlsx) dengan sesi login. */
export async function unduhBerkas(path: string): Promise<{ blob: Blob; nama: string }> {
  try {
    const res = await fetch(`${BASE_URL}/api${path}`, { credentials: "include" });
    if (res.status === 401) sesiKedaluwarsa(path);
    if (!res.ok) {
      let pesan = "Gagal mengunduh berkas.";
      try {
        const json: unknown = await res.json();
        if (json && typeof json === "object" && "message" in json && typeof json.message === "string") {
          pesan = json.message;
        }
      } catch {
        /* respons bukan JSON */
      }
      throw new ApiError(pesan, res.status);
    }
    const blob = await res.blob();
    const disposisi = res.headers.get("content-disposition") ?? "";
    const cocok = /filename="?([^";]+)"?/i.exec(disposisi);
    return { blob, nama: cocok?.[1] ?? "laporan.xlsx" };
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Tidak dapat menghubungi server. Coba lagi.", 0);
  }
}

/** Unggah foto produk/paket ke backend (diteruskan ke Supabase Storage). */
export async function unggahFoto(file: File): Promise<string> {
  try {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${BASE_URL}/api/admin/upload/foto`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (res.status === 401) sesiKedaluwarsa("/admin/upload/foto");
    const json: unknown = await res.json().catch(() => null);
    return baca<{ url: string }>(res.status, json).data.url;
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Tidak dapat menghubungi server. Coba lagi.", 0);
  }
}
