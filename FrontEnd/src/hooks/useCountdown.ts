import { useEffect, useState } from "react";

/** Sisa detik menuju waktu ISO; berhenti di 0. */
export function useCountdown(selesaiPada: string | null): number {
  const hitung = () =>
    selesaiPada ? Math.max(0, Math.floor((new Date(selesaiPada).getTime() - Date.now()) / 1000)) : 0;

  const [sisa, setSisa] = useState<number>(hitung);

  useEffect(() => {
    setSisa(hitung());
    if (!selesaiPada) return;
    const timer = window.setInterval(() => {
      setSisa(hitung());
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selesaiPada]);

  return sisa;
}
