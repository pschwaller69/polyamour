'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthLayout } from '@/components/AuthLayout';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Alert, Button, Field, inputClass } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';

export default function SignupPage() {
  const router = useRouter();
  const { session, profile, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!loading && session) router.replace(routeFor(profile));
  }, [loading, session, profile, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) {
      setError('Choisis un mot de passe d’au moins 10 caractères.');
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/bienvenue` },
    });
    if (error) setError(errorMessage(error));
    else if (data.session) router.replace('/bienvenue');
    else setSent(true);
    setBusy(false);
  };

  return (
    <AuthLayout
      title="Rejoindre Polyamour"
      footer={
        <>
          Déjà membre ?{' '}
          <Link href="/connexion" className="font-semibold text-plum-700 hover:underline">
            Se connecter
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-3">
          <Alert kind="success">
            Un e-mail de confirmation vient d’être envoyé à <strong>{email}</strong>. Clique sur le lien pour continuer ton inscription.
          </Alert>
          <p className="text-sm text-ink-500">Rien reçu ? Regarde dans tes indésirables ou réessaie dans quelques minutes.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-ink-600">
            L’inscription prend une dizaine de minutes : charte, questionnaire d’intentions, profil et photos. Ton profil sera ensuite relu par
            l’équipe de modération, généralement sous 48 h.
          </p>
          <Field label="E-mail">
            <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Mot de passe" hint="10 caractères minimum.">
            <input className={inputClass} type="password" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-ink-700">
            <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-4 w-4 accent-plum-700" />
            J’ai 18 ans ou plus.
          </label>
          {error && <Alert kind="error">{error}</Alert>}
          <Button type="submit" disabled={busy || !adult} className="w-full">
            {busy ? 'Création…' : 'Créer mon compte'}
          </Button>
          <p className="text-xs text-ink-500">
            En continuant, tu acceptes nos <Link href="/cgu" className="underline">CGU</Link> et notre{' '}
            <Link href="/confidentialite" className="underline">politique de confidentialité</Link>.
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
