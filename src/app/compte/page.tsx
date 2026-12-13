'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { AccountData } from '@/components/AccountData';
import { isUsable, routeFor, useAuth } from '@/components/AuthProvider';
import { Logo } from '@/components/Logo';
import { NoticesList } from '@/components/Notices';
import { Button, Card, Spinner } from '@/components/ui';

export default function AccountStatus() {
  const { session, profile, loading, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/connexion');
    else if (!profile || isUsable(profile) || ['draft', 'needs_info', 'pending'].includes(profile.status)) router.replace(routeFor(profile));
  }, [loading, session, profile, router]);

  if (loading || !profile) return <Spinner />;

  const title =
    profile.status === 'suspended'
      ? `Ton compte est suspendu jusqu’au ${new Date(profile.suspended_until ?? '').toLocaleDateString('fr-FR', { dateStyle: 'long' })}`
      : profile.status === 'banned'
        ? 'Ton compte a été fermé'
        : 'Ton inscription n’a pas été retenue';

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <div className="mb-8 flex justify-center">
        <Logo />
      </div>
      <Card className="space-y-4 p-6">
        <h1 className="text-xl font-bold text-ink-900">{title}</h1>
        <p className="text-sm text-ink-600">
          Voici la décision motivée de l’équipe de modération. Tu peux la contester une fois : un·e autre membre de l’équipe examinera ton
          recours.
        </p>
        <NoticesList userId={profile.id} />
      </Card>
      <Card className="mt-6 space-y-4 p-6">
        <h2 className="font-bold text-ink-900">Tes données</h2>
        <AccountData />
        <Button variant="ghost" onClick={() => signOut().then(() => router.replace('/'))}>
          Se déconnecter
        </Button>
      </Card>
    </div>
  );
}
