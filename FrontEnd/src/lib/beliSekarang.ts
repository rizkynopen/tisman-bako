import type { ItemKeranjangLokal } from "@/context/CartContext";

const KUNCI = "tisman-bako.beli-sekarang";

/** Menyimpan satu item untuk alur "Beli Sekarang" (tanpa menyentuh keranjang). */
export function simpanBeliSekarang(item: ItemKeranjangLokal[]): void {
  sessionStorage.setItem(KUNCI, JSON.stringify(item));
}

export function bacaBeliSekarang(): ItemKeranjangLokal[] {
  try {
    const mentah = sessionStorage.getItem(KUNCI);
    return mentah ? (JSON.parse(mentah) as ItemKeranjangLokal[]) : [];
  } catch {
    return [];
  }
}

export function hapusBeliSekarang(): void {
  sessionStorage.removeItem(KUNCI);
}
