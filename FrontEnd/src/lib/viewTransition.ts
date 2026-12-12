type DocumentWithTransition = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

/**
 * Transisi antar-route dengan View Transition API (DESIGN-SYSTEM §8).
 * Otomatis nonaktif bila browser tidak mendukung atau pengguna meminta
 * reduced motion — fallback-nya langsung menjalankan update.
 */
export function withViewTransition(update: () => void): void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as DocumentWithTransition;
  if (!doc.startViewTransition || reduce) {
    update();
    return;
  }
  doc.startViewTransition(update);
}
