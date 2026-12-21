import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../services';
import { setAuthLostHandler, tokenStore } from '../services/api';
import type { User } from '../utils/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string, remember: boolean) => Promise<User>;
  loginWithGoogle: (credential: string, remember: boolean) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    if (!tokenStore.access && !tokenStore.refresh) {
      setUser(null);
      return;
    }
    try {
      setUser(await authApi.me());
    } catch (e) {
      // Интернет жок же сервер жооп бербесе, кирүү маалыматы сакталып калат: кийинки ачууда кайра кирет
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 401 || status === 403) tokenStore.clear();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    setAuthLostHandler(() => setUser(null));
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = useCallback(async (username: string, password: string, remember: boolean) => {
    const res = await authApi.login(username, password, remember);
    tokenStore.set(res.accessToken, res.refreshToken, remember);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithGoogle = useCallback(async (credential: string, remember: boolean) => {
    const res = await authApi.google(credential, remember);
    tokenStore.set(res.accessToken, res.refreshToken, remember);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* сессия мурунтан бүткөн болушу мүмкүн */
    }
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, loginWithGoogle, logout, refreshUser }),
    [user, loading, login, loginWithGoogle, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
