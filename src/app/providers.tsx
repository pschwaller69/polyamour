'use client';
import { useEffect, type ReactNode } from 'react';
import { AuthProvider } from '@/components/AuthProvider';
import { isConfigured } from '@/lib/supabase';

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  if (!isConfigured) {
    return (
      <div className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-bold">Configuration manquante</h1>
        <p className="mt-2 text-ink-600">
          Renseigne les variables NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (voir README), puis redéploie.
        </p>
      </div>
    );
  }
  return <AuthProvider>{children}</AuthProvider>;
}
