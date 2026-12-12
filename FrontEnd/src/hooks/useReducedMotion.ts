import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/** Satu sumber kebenaran untuk reduced motion (DESIGN-SYSTEM §7). */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState<boolean>(() =>
    typeof window === "undefined" ? false : window.matchMedia(QUERY).matches,
  );

  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    setReduce(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduce(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduce;
}
