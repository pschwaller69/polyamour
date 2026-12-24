import Link from 'next/link';
import type { ReactNode } from 'react';
import { LEGAL } from '@/lib/legal';
import { BackToApp } from './BackToApp';
import { Logo } from './Logo';

export function LegalPage({ title, updated = LEGAL.updated, children }: { title: string; updated?: string; children: ReactNode }) {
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

/** Affiche la valeur si elle est renseignée dans src/lib/legal.ts, sinon un repère « à compléter » bien visible. */
export function Fill({ value, label }: { value: string | null | undefined; label: string }) {
  if (value) return <>{value}</>;
  return <mark className="rounded bg-amber-100 px-1 text-amber-900">[à compléter : {label}]</mark>;
}

/** Lien e-mail cliquable. */
export function Mail({ to }: { to: string }) {
  return (
    <a href={`mailto:${to}`} className="underline">
      {to}
    </a>
  );
}
