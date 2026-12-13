'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isConfigured, supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

interface AuthState {
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null,
  userId: null,
  profile: null,
  loading: true,
  refresh: async () => null,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid: string | undefined) => {
    if (!uid) {
      setProfile(null);
      return null;
    }
    const { data } = await supabase().from('profiles').select('*').eq('id', uid).maybeSingle();
    setProfile((data as Profile) ?? null);
    return (data as Profile) ?? null;
  }, []);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    const sb = supabase();
    let first = true;
    sb.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) {
        await sb.rpc('touch_last_seen');
        await loadProfile(data.session.user.id);
      }
      setLoading(false);
      first = false;
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!first) void loadProfile(s?.user.id);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const refresh = useCallback(() => loadProfile(session?.user.id), [loadProfile, session]);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, userId: session?.user.id ?? null, profile, loading, refresh, signOut }}>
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
