/** Bentuk response backend — Pembagian-Kerja §3.1 */

export interface Meta {
  page: number;
  per: number;
  total: number;
}

export interface ApiOk<T> {
  ok: true;
  data: T;
  meta?: Meta;
}

export interface ApiErr {
  ok: false;
  message: string;
}

export type ApiResponse<T> = ApiOk<T> | ApiErr;

/** Hasil paginasi yang dipakai halaman */
export interface HasilHalaman<T> {
  data: T;
  meta: Meta;
}
