import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { KUNCI_SESI } from "@/lib/konstanta";
import type { User } from "@/types/models";

interface AuthApi {
  user: User | null;
  masuk: (identitas: string, password: string) => Promise<User>;
  keluar: () => void;
  /** Menyimpan perubahan profil (nama / no HP) ke sesi lokal. */
  perbaruiPengguna: (pengguna: User) => void;
}

const AuthContext = createContext<AuthApi | null>(null);

function bacaSesi(): User | null {
  try {
    const mentah = localStorage.getItem(KUNCI_SESI);
    return mentah ? (JSON.parse(mentah) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(bacaSesi);

  const masuk = useCallback(async (identitas: string, password: string) => {
    const { data } = await api.post<User>("/auth/login", { identitas, password });
    localStorage.setItem(KUNCI_SESI, JSON.stringify(data));
    setUser(data);
    return data;
  }, []);

  const keluar = useCallback(() => {
    void api.post<null>("/auth/logout").catch(() => undefined);
    localStorage.removeItem(KUNCI_SESI);
    setUser(null);
  }, []);

  const perbaruiPengguna = useCallback((pengguna: User) => {
    localStorage.setItem(KUNCI_SESI, JSON.stringify(pengguna));
    setUser(pengguna);
  }, []);

  const nilai = useMemo<AuthApi>(
    () => ({ user, masuk, keluar, perbaruiPengguna }),
    [user, masuk, keluar, perbaruiPengguna],
  );

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
