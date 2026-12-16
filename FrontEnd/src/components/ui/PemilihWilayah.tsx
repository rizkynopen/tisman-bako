import { useEffect, useId, useState } from "react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";

interface Wilayah {
  provinsi: string;
  kota: string;
  kecamatan: string;
  kode_pos: string;
  label: string;
}

const GAYA_INPUT =
  "h-11 w-full rounded-xl border border-border bg-field px-3.5 text-sm text-text " +
  "placeholder:text-muted/50 transition-colors duration-[120ms] outline-none " +
  "focus-visible:border-accent/60 focus-visible:ring-2 focus-visible:ring-accent/40";

/** Pencarian kota/kecamatan/kode pos dari data wilayah Indonesia yang nyata. */
export function PemilihWilayah({
  kota,
  kodePos,
  onChange,
  galat,
}: {
  kota: string;
  kodePos: string;
  onChange: (kota: string, kodePos: string) => void;
  galat?: string;
}) {
  const id = useId();
  const terpilih = kota && kodePos ? `${kota} · ${kodePos}` : "";
  const [q, setQ] = useState(terpilih);
  const [hasil, setHasil] = useState<Wilayah[]>([]);
  const [mencari, setMencari] = useState(false);
  const [gagalCari, setGagalCari] = useState(false);

  useEffect(() => {
    const teks = q.trim();
    if (terpilih && teks === terpilih) {
      setHasil([]);
      setMencari(false);
      setGagalCari(false);
      return;
    }
    if (teks.length < 2) {
      setHasil([]);
      setMencari(false);
      setGagalCari(false);
      return;
    }
    let batal = false;
    setMencari(true);
    setGagalCari(false);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<Wilayah[]>(
          `/wilayah?q=${encodeURIComponent(teks)}&limit=8`,
        );
        if (!batal) setHasil(data);
      } catch {
        if (!batal) {
          setHasil([]);
          setGagalCari(true);
        }
      } finally {
        if (!batal) setMencari(false);
      }
    }, 300);
    return () => {
      batal = true;
      clearTimeout(timer);
    };
  }, [q, terpilih]);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-text">
        Kota/Kecamatan/Kode pos <span className="text-accent">*</span>
      </label>
      <input
        id={id}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Ketik nama kota/kecamatan atau kode pos"
        autoComplete="off"
        aria-describedby={`${id}-bantuan`}
        className={cn(GAYA_INPUT, galat && "border-danger focus-visible:border-danger")}
      />
      {mencari ? <p className="text-xs text-muted">Mencari lokasi…</p> : null}
      {!mencari && gagalCari ? (
        <p className="text-xs text-danger">Data wilayah gagal dimuat. Coba lagi.</p>
      ) : null}
      {!mencari &&
      !gagalCari &&
      q.trim() !== terpilih &&
      q.trim().length >= 2 &&
      hasil.length === 0 ? (
        <p className="text-xs text-muted">Lokasi tidak ditemukan.</p>
      ) : null}
      {hasil.length > 0 ? (
        <ul className="flex max-h-56 flex-col overflow-y-auto rounded-xl border border-border bg-surface p-1">
          {hasil.map((w) => (
            <li key={`${w.provinsi}-${w.kota}-${w.kecamatan}-${w.kode_pos}`}>
              <button
                type="button"
                onClick={() => {
                  onChange(w.kota, w.kode_pos);
                  setQ(`${w.kota} · ${w.kode_pos}`);
                  setHasil([]);
                }}
                className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left text-[12px] text-text hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="font-semibold">
                  {w.kecamatan}, {w.kota}
                </span>
                <span className="text-muted">
                  {w.provinsi} · {w.kode_pos}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p
        id={`${id}-bantuan`}
        className={cn("text-xs", galat ? "text-danger" : "text-muted")}
      >
        {galat ?? (terpilih ? `Terpilih: ${terpilih}` : "Pilih lokasi dari hasil pencarian.")}
      </p>
    </div>
  );
}
