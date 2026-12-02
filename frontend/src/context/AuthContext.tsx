import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "../types";
import { loginRequest, logoutRequest, meRequest } from "../api/auth";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const u = await meRequest();
        if (!cancelled) setUser(u);
      } catch { /* not logged in */ }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, []);

  async function login(username: string, password: string) {
    const u = await loginRequest(username, password);
    setUser(u);
    return u;
  }
  async function logout() {
    try { await logoutRequest(); } finally { setUser(null); }
  }
  async function refreshMe() { setUser(await meRequest()); }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, setUser, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}