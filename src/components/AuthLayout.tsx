import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from './Logo';

export function AuthLayout({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-5 py-10">
      <Link href="/" className="mb-10">
        <Logo />
      </Link>
      <div className="w-full max-w-md rounded-3xl border border-ink-100 bg-surface p-7 shadow-sm">
        <h1 className="mb-6 text-2xl font-bold text-ink-900">{title}</h1>
        {children}
      </div>
      {footer && <div className="mt-6 text-sm text-ink-600">{footer}</div>}
    </div>
  );
}
