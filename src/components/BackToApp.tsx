'use client';
import Link from 'next/link';
import { routeFor, useAuth } from './AuthProvider';

/** Lien de retour vers l'application, affiché sur les pages publiques quand on est connecté·e. */
export function BackToApp() {
  const { userId, profile } = useAuth();
  if (!userId) return null;
  return (
    <Link href={routeFor(profile)} className="mb-6 inline-block text-sm font-semibold text-plum-700 hover:underline">
      ← Retour à l’application
    </Link>
  );
}
