'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Alert, Button, Field, inputClass } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { session, profile, loading, refresh } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [magicSent, setMagicSent] = useState(false);

  useEffect(() => {
    if (!loading && session) {
      const next = params.get('suite');
      const target = routeFor(profile);
      router.replace(target === '/decouvrir' && next?.startsWith('/') ? next : target);
    }
  }, [loading, session, profile, params, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase().auth.signInWithPassword({ email, password });
    if (error) setError(errorMessage(error));
    else await refresh();
    setBusy(false);
  };

  const magic = async () => {
    if (!email) {
      setError('Indique ton adresse e-mail pour recevoir un lien de connexion.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/connexion` },
    });
    if (error) setError(errorMessage(error));
    else setMagicSent(true);
    setBusy(false);
  };

  return (
    <AuthLayout
      title="Se connecter"
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link href="/inscription" className="font-semibold text-plum-700 hover:underline">
            Rejoindre Polyamour
          </Link>
        </>
      }
    >
      {magicSent ? (
        <Alert kind="success">Si un compte existe pour {email}, un lien de connexion vient d’être envoyé. Pense à vérifier tes indésirables.</Alert>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail">
            <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Mot de passe">
            <input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <Alert kind="error">{error}</Alert>}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Connexion…' : 'Se connecter'}
          </Button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" onClick={magic} className="font-semibold text-plum-700 hover:underline">
              Recevoir un lien magique
            </button>
            <Link href="/mot-de-passe" className="text-ink-500 hover:underline">
              Mot de passe oublié ?
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
