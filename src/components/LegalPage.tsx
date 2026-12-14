import Link from 'next/link';
import type { ReactNode } from 'react';
import { BackToApp } from './BackToApp';
import { Logo } from './Logo';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Link href="/" className="mb-8 inline-block">
        <Logo />
      </Link>
      <div>
        <BackToApp />
      </div>
      <h1 className="text-3xl font-extrabold text-ink-900">{title}</h1>
      <p className="mt-1 text-sm text-ink-500">Dernière mise à jour : {updated}</p>
      <div className="prose-legal mt-6">{children}</div>
      <p className="mt-12 text-sm text-ink-500">
        <Link href="/charte" className="underline">Charte</Link> · <Link href="/cgu" className="underline">CGU</Link> ·{' '}
        <Link href="/confidentialite" className="underline">Confidentialité</Link> · <Link href="/mentions-legales" className="underline">Mentions légales</Link>
      </p>
    </div>
  );
}
