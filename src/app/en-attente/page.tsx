'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { routeFor, useAuth } from '@/components/AuthProvider';
import { Logo } from '@/components/Logo';
import { Button, Card, Spinner } from '@/components/ui';

export default function Pending() {
  const { session, profile, loading, refresh, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/connexion');
    else if (profile?.status !== 'pending') router.replace(routeFor(profile));
  }, [loading, session, profile, router]);

  useEffect(() => {
    const t = setInterval(() => void refresh(), 60_000);
    return () => clearInterval(t);
  }, [refresh]);

  if (loading || profile?.status !== 'pending') return <Spinner />;

  return (
    <div className="mx-auto max-w-lg px-5 py-12">
      <div className="mb-8 flex justify-center">
        <Logo />
      </div>
      <Card className="space-y-4 p-7 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-plum-100 text-2xl">⏳</div>
        <h1 className="text-xl font-bold text-ink-900">Ton dossier est entre de bonnes mains</h1>
        <p className="text-ink-600">
          Merci {profile.display_name} ! Un·e modérateur·rice va relire ton profil, généralement sous 48 h. Tu pourras alors découvrir les membres,
          échanger et participer à la communauté.
        </p>
        <p className="text-sm text-ink-500">Cette page se met à jour automatiquement.</p>
        <div className="flex justify-center gap-3 pt-2">
          <Button variant="secondary" onClick={() => refresh()}>
            Actualiser
          </Button>
          <Button variant="ghost" onClick={() => signOut().then(() => router.replace('/'))}>
            Se déconnecter
          </Button>
        </div>
      </Card>
    </div>
  );
}
