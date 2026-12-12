import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/cn";

type JenisToast = "sukses" | "info" | "galat";

interface ToastItem {
  id: number;
  pesan: string;
  jenis: JenisToast;
}

interface ToastApi {
  tampilkan: (pesan: string, jenis?: JenisToast) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const GAYA: Record<JenisToast, string> = {
  sukses: "border-ok/40 text-text",
  info: "border-border text-text",
  galat: "border-danger/40 text-text",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ToastItem[]>([]);
  const nomor = useRef(0);
  const timer = useRef<number[]>([]);

  const tampilkan = useCallback((pesan: string, jenis: JenisToast = "sukses") => {
    const id = (nomor.current += 1);
    setItem((daftar) => [...daftar, { id, pesan, jenis }]);
    const t = window.setTimeout(() => {
      setItem((daftar) => daftar.filter((i) => i.id !== id));
    }, 4000);
    timer.current.push(t);
  }, []);

  useEffect(() => {
    const daftarTimer = timer.current;
    return () => {
      daftarTimer.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const nilai = useMemo<ToastApi>(() => ({ tampilkan }), [tampilkan]);

  return (
    <ToastContext.Provider value={nilai}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence initial={false}>
          {item.map((i) => (
            <motion.div
              key={i.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
              role="status"
              className={cn(
                "glass pointer-events-auto max-w-[92vw] rounded-full px-5 py-3 text-sm shadow-card",
                GAYA[i.jenis],
              )}
            >
              {i.pesan}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast harus dipakai di dalam ToastProvider");
  return ctx;
}
