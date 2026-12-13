'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Alert, Button, Field, inputClass } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';

export default function ResetPage() {
  const router = useRouter();
  const { session, profile } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) return setError('10 caractères minimum.');
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password });
    if (error) setError(errorMessage(error));
    else router.replace(routeFor(profile));
    setBusy(false);
  };

  return (
    <AuthLayout title="Nouveau mot de passe">
      {!session ? (
        <Alert kind="warning">Ce lien a expiré ou a déjà servi. Redemande un lien depuis « Mot de passe oublié ».</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nouveau mot de passe">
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
