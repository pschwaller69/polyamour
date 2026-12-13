'use client';
import { useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { Alert, Button, Field, inputClass } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';

export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/nouveau-mot-de-passe` });
    if (error) setError(errorMessage(error));
    else setSent(true);
    setBusy(false);
  };

  return (
    <AuthLayout title="Mot de passe oublié">
      {sent ? (
        <Alert kind="success">Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail">
            <input className={inputClass} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <Alert kind="error">{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">
            Envoyer le lien
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
