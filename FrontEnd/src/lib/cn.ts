import { clsx, type ClassValue } from "clsx";

/** Penggabung className — clsx sudah menangani falsy bersarang. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
