'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { readTheme, storeTheme } from '@/lib/theme';
import { call } from '@/lib/api';
import type { Profile } from '@/lib/types';

interface Me {
  userId: string;
  email: string;
  profile: Profile | null;
}

interface AuthState {
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  userId: null,
  email: null,
  profile: null,
  loading: true,
  refresh: async () => null,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const m = await call<Me | null>('me');
      // Le thème choisi sur le compte suit sur tous les appareils.
      const t = m?.profile?.theme;
      if ((t === 'light' || t === 'dark') && readTheme() !== t) storeTheme(t);
      setMe(m);
      return m?.profile ?? null;
    } catch {
      setMe(null);
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh().finally(() => setLoading(false));
  }, [refresh]);

  const signOut = useCallback(async () => {
    await call('logout').catch(() => {});
    setMe(null);
  }, []);

  return (
    <AuthContext.Provider value={{ userId: me?.userId ?? null, email: me?.email ?? null, profile: me?.profile ?? null, loading, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

/** Le membre peut-il utiliser l'application (profil validé, pas de sanction en cours) ? */
export function isUsable(p: Profile | null): boolean {
  if (!p) return false;
  if (p.status === 'active') return true;
  return p.status === 'suspended' && !!p.suspended_until && new Date(p.suspended_until) <= new Date();
}

export function routeFor(p: Profile | null): string {
  if (!p || p.status === 'draft' || p.status === 'needs_info') return '/bienvenue';
  if (p.status === 'pending') return '/en-attente';
  if (isUsable(p)) return '/decouvrir';
  return '/compte';
}
