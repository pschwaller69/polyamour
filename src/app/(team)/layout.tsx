'use client';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';

export default function TeamLayout({ children }: { children: ReactNode }) {
  return <AppShell requireTeam>{children}</AppShell>;
}
