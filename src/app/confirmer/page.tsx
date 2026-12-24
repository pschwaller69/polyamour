'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Alert, Button, Field, inputClass } from '@/components/ui';
import { call, errorMessage } from '@/lib/api';

/**
 * Le lien reçu par e-mail ouvre cette page, qui n'agit qu'au clic :
 * les antivirus de messagerie qui « visitent » les liens ne consomment donc pas le jeton.
 */
function Confirm() {
  const router = useRouter();
  const token = useSearchParams().get('jeton');
  const { refresh } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('confirmEmail', { token, password });
      router.replace(routeFor(await refresh()));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Confirmation de ton adresse">
      <div className="space-y-4">
        {error && <Alert kind="error">{error}</Alert>}
        {!token ? (
          <Alert kind="warning">Ce lien est incomplet.</Alert>
        ) : (
          <form onSubmit={go} className="space-y-4">
            <Field label="Mot de passe" hint="Celui que tu as choisi à l’inscription.">
              <input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'Un instant…' : 'Confirmer mon adresse'}
            </Button>
          </form>
        )}
        <p className="text-center text-sm">
          <Link href="/connexion" className="text-plum-700 hover:underline">
            Retour à la connexion
          </Link>
          {' · '}
          <Link href="/mot-de-passe" className="text-plum-700 hover:underline">
            Mot de passe oublié ?
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Confirm />
    </Suspense>
  );
}
