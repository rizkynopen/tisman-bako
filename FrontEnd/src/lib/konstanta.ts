import type { Kategori } from "@/types/models";

export const NAMA_SITUS = "Tisman Bako";
export const KUNCI_SESI = "tisman-bako.sesi";

/** Ilustrasi per kategori — pengganti foto asli sampai aset tersedia. */
export const FOTO_KATEGORI: Record<Kategori, string> = {
  Tembakau: "/img/kategori/tembakau.svg",
  Papir: "/img/kategori/papir.svg",
  Filter: "/img/kategori/filter.svg",
  Aksesori: "/img/kategori/aksesori.svg",
  Paket: "/img/kategori/paket.svg",
};

export const FOTO_PLACEHOLDER = "/img/kategori/tembakau.svg";
