'use client';
import { useEffect, type ReactNode } from 'react';
import { AuthProvider } from '@/components/AuthProvider';
import { useSystemThemeSync } from '@/lib/theme';

export function Providers({ children }: { children: ReactNode }) {
  useSystemThemeSync();
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  return <AuthProvider>{children}</AuthProvider>;
}
