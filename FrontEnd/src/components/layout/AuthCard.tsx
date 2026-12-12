import type { ReactNode } from "react";

/** Kartu terpusat untuk masuk/daftar/lupa password — mengikuti prototype. */
export function AuthCard({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="container-page flex justify-center py-12">
      <div className="w-full max-w-[460px] rounded-2xl border border-border bg-surface px-7 py-8 sm:px-9">
        <div className="flex flex-col items-center gap-1">
          <img src="/brand/emblem.svg" alt="" width={84} height={84} className="size-[84px]" />
          <span className="wordmark text-[13px] text-text">Tisman Bako</span>
        </div>
        <h1 className="mt-4 text-center font-display text-[26px] font-extrabold tracking-tight">{judul}</h1>
        {children}
      </div>
    </section>
  );
}
