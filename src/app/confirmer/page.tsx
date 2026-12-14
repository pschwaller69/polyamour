'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Alert, Button } from '@/components/ui';
import { call, errorMessage } from '@/lib/api';

/**
 * Le lien reçu par e-mail ouvre cette page, qui n'agit qu'au clic :
 * les antivirus de messagerie qui « visitent » les liens ne consomment donc pas le jeton.
 */
function Confirm() {
  const router = useRouter();
  const token = useSearchParams().get('jeton');
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await call('confirmEmail', { token });
      router.replace(routeFor(await refresh()));
    } catch (e) {
      setError(errorMessage(e));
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
          <Button onClick={go} disabled={busy} className="w-full">
            {busy ? 'Un instant…' : 'Confirmer mon adresse'}
          </Button>
        )}
        <p className="text-center text-sm">
          <Link href="/connexion" className="text-plum-700 hover:underline">
            Retour à la connexion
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
