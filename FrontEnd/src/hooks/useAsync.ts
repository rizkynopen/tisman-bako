import { useCallback, useEffect, useState } from "react";

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * Pemuat data dengan tiga state wajib (loading / data / error) + reload.
 * `loader` sengaja tidak masuk dependency: pemanggil memberi `deps` eksplisit.
 */
export function useAsync<T>(
  loader: () => Promise<T>,
  deps: readonly unknown[],
): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: true, error: null });
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let hidup = true;
    setState((sebelum) => ({ ...sebelum, loading: true, error: null }));

    loader()
      .then((hasil) => {
        if (hidup) setState({ data: hasil, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (!hidup) return;
        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error.message : "Terjadi kesalahan.",
        });
      });

    return () => {
      hidup = false;
    };
    // deps disediakan pemanggil; loader sering berupa closure baru tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  return { ...state, reload };
}
