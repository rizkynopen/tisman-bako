import type { StatusStok } from "@/types/models";

const angkaFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

const tanggalFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeZone: "Asia/Jakarta",
});

const tanggalJamFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

/** 35000 → "Rp35.000" (tanpa spasi, seperti prototype). */
export function rupiah(nilai: number): string {
  return `Rp${angkaFormatter.format(nilai)}`;
}

const tanggalPendekFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export function tanggalPendek(iso: string): string {
  return tanggalPendekFormatter.format(new Date(iso));
}

export function tanggal(iso: string): string {
  return tanggalFormatter.format(new Date(iso));
}

export function tanggalJam(iso: string): string {
  return tanggalJamFormatter.format(new Date(iso));
}

/** Label status stok — §6.3 spesifikasi. */
export const LABEL_STOK: Record<StatusStok, string> = {
  tersedia: "Tersedia",
  menipis: "Stok Menipis",
  habis: "Stok Habis",
};

/** Ambang "menipis" ≤ 5 — D5, hanya untuk tampilan; backend tetap otoritas. */
export function statusStokDari(stok: number): StatusStok {
  if (stok <= 0) return "habis";
  if (stok <= 5) return "menipis";
  return "tersedia";
}

/** Sisa waktu dalam format mm:ss untuk countdown QRIS 15 menit. */
export function sisaWaktu(detik: number): string {
  const aman = Math.max(0, Math.floor(detik));
  const menit = Math.floor(aman / 60);
  const sisa = aman % 60;
  return `${String(menit).padStart(2, "0")}:${String(sisa).padStart(2, "0")}`;
}
