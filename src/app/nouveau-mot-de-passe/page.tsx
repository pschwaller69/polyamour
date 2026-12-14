'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Alert, Button, Field, inputClass } from '@/components/ui';
import { call, errorMessage } from '@/lib/api';

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get('jeton');
  const { refresh } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) return setError('10 caractères minimum.');
    setBusy(true);
    setError(null);
    try {
      await call('resetPassword', { token, password });
      router.replace(routeFor(await refresh()));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Nouveau mot de passe">
      {!token ? (
        <Alert kind="warning">Ce lien est incomplet. Redemande un lien depuis « Mot de passe oublié ».</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nouveau mot de passe" hint="10 caractères minimum.">
            <input className={inputClass} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <Alert kind="error">{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">
            Enregistrer
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
