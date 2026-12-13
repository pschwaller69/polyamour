'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    if (!url || !key) {
      throw new Error('Supabase n’est pas configuré : renseigne NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
    }
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
  }
  return client;
}

/** Message d'erreur lisible en français à partir d'une erreur Supabase. */
export function errorMessage(e: unknown): string {
  const raw = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const map: Record<string, string> = {
    'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
    'Email not confirmed': 'Confirme d’abord ton adresse e-mail grâce au lien reçu.',
    'User already registered': 'Un compte existe déjà avec cette adresse.',
    'Password should be at least 6 characters': 'Le mot de passe doit faire au moins 10 caractères.',
    'new row violates row-level security policy': 'Action non autorisée.',
    'duplicate key value violates unique constraint': 'C’est déjà fait.',
    'Failed to fetch': 'Connexion impossible. Vérifie ton réseau.',
    'Email rate limit exceeded': 'Trop de tentatives, réessaie dans quelques minutes.',
  };
  for (const [k, v] of Object.entries(map)) if (raw.includes(k)) return v;
  return raw;
}
