'use client';
import { useEffect, useState } from 'react';
import { APP_COMMIT, versionLabel } from '@/lib/version';

const REPO = 'https://github.com/pschwaller69/polyamour';

/** Numéro de version, commit et date de mise en ligne (rendu côté navigateur pour l'heure locale). */
export function AppVersion({ className = '' }: { className?: string }) {
  const [label, setLabel] = useState('');
  useEffect(() => setLabel(versionLabel()), []);
  if (!label) return null;
  return (
    <span className={`text-xs text-ink-400 ${className}`} title="Version en ligne">
      {APP_COMMIT ? (
        <a href={`${REPO}/commit/${APP_COMMIT}`} target="_blank" rel="noreferrer" className="hover:underline">
          {label}
        </a>
      ) : (
        label
      )}
    </span>
  );
}
