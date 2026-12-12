import { useEffect } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Satu instance Lenis di root (DESIGN-SYSTEM §6.3).
 * - `lenis.on("scroll", ScrollTrigger.update)` — tanpa scrollerProxy.
 * - RAF tunggal; GSAP & ScrollTrigger diimpor lazy agar tidak masuk bundle awal.
 * - Mati total saat prefers-reduced-motion (Lenis dibiarkan tidak dibuat).
 */
export function useSmoothScroll(): void {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;

    let berhenti: (() => void) | undefined;
    let dibatalkan = false;

    void (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (dibatalkan) return;

      gsap.registerPlugin(ScrollTrigger);

      const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);

      let raf = 0;
      const tick = (time: number) => {
        lenis.raf(time * 1000);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      berhenti = () => {
        cancelAnimationFrame(raf);
        lenis.destroy();
        ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      };
    })();

    return () => {
      dibatalkan = true;
      berhenti?.();
    };
  }, [reduce]);
}
