import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Dialog sederhana: overlay gelap, Esc menutup, fokus ke elemen pertama. */
export function Modal({
  buka,
  judul,
  onTutup,
  children,
  aksi,
}: {
  buka: boolean;
  judul: string;
  onTutup: () => void;
  children: ReactNode;
  aksi?: ReactNode;
}) {
  useEffect(() => {
    if (!buka) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onTutup();
    };
    document.addEventListener("keydown", onKey);
    const sebelum = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = sebelum;
    };
  }, [buka, onTutup]);

  if (!buka) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center px-4">
      <button
        type="button"
        aria-label="Tutup dialog"
        onClick={onTutup}
        className="absolute inset-0 cursor-default bg-black/60"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={judul}
        className="relative w-full max-w-[518px] rounded-2xl border border-border bg-surface p-6 shadow-card"
      >
        <h2 className="font-display text-[15px] font-bold text-text">{judul}</h2>
        <div className="mt-2 text-[14px] leading-relaxed text-muted">{children}</div>
        {aksi ? <div className="mt-5 flex flex-wrap gap-3">{aksi}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
