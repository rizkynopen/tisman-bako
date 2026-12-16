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
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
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
        className="relative flex max-h-[calc(100dvh-3rem)] w-full max-w-[518px] flex-col rounded-2xl border border-border bg-surface shadow-card"
      >
        <h2 className="shrink-0 px-6 pt-6 font-display text-[15px] font-bold text-text">{judul}</h2>
        <div
          data-modal-scroll
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-2 text-[14px] leading-relaxed text-muted"
        >
          {children}
        </div>
        {aksi ? <div className="flex shrink-0 flex-wrap gap-3 px-6 pb-6 pt-3">{aksi}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
