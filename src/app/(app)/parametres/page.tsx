'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { AppVersion } from '@/components/AppVersion';
import { AccountData } from '@/components/AccountData';
import { useAuth } from '@/components/AuthProvider';
import { InstallButton } from '@/components/InstallButton';
import { NoticesList } from '@/components/Notices';
import { ThemePicker } from '@/components/ThemePicker';
import { Alert, Badge, Button, Card } from '@/components/ui';
import { CHARTER, formatDate, REPORT_REASONS } from '@/lib/labels';
import { currentSubscription, disablePush, enablePush, pushAvailable } from '@/lib/push';
import { call, errorMessage } from '@/lib/api';

function PushToggle({ userId }: { userId: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    currentSubscription().then((s) => setOn(!!s)).catch(() => setOn(false));
  }, []);
  if (!pushAvailable())
    return <p className="text-sm text-ink-500">Notifications indisponibles sur cet appareil. Sur iPhone, installe d’abord Polyamour sur l’écran d’accueil (Partager → Sur l’écran d’accueil).</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink-600">Les notifications sont discrètes : elles n’affichent ni le nom de la personne ni le contenu du message.</p>
      <Button
        variant={on ? 'secondary' : 'primary'}
        onClick={async () => {
          setError(null);
          try {
            if (on) await disablePush();
            else await enablePush();
            setOn(!on);
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      >
        {on ? 'Désactiver les notifications' : 'Activer les notifications'}
      </Button>
      {error && <Alert kind="error">{error}</Alert>}
    </div>
  );
}

function Blocked() {
  const [rows, setRows] = useState<{ blocked_id: string; display_name: string; created_at: string }[]>([]);
  const load = useCallback(async () => {
    setRows(await call<typeof rows>('myBlocks').catch(() => []));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  if (!rows.length) return <p className="text-sm text-ink-500">Tu n’as bloqué personne.</p>;
  return (
    <ul className="divide-y divide-ink-100">
      {rows.map((r) => (
        <li key={r.blocked_id} className="flex items-center justify-between py-2.5">
          <span className="text-sm text-ink-800">{r.display_name}</span>
          <Button
            variant="ghost"
            onClick={async () => {
              await call('unblock', { id: r.blocked_id }).catch(() => {});
              await load();
            }}
          >
            Débloquer
          </Button>
        </li>
      ))}
    </ul>
  );
}

function MyReports({ userId }: { userId: string }) {
  const [rows, setRows] = useState<{ id: string; reason: string; status: string; created_at: string }[]>([]);
  useEffect(() => {
    call<typeof rows>('myReports')
      .then(setRows)
      .catch(() => {});
  }, [userId]);
  if (!rows.length) return <p className="text-sm text-ink-500">Aucun signalement envoyé.</p>;
  return (
    <ul className="divide-y divide-ink-100">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
          <span className="text-ink-800">{REPORT_REASONS[r.reason] ?? r.reason}</span>
          <span className="flex items-center gap-2">
            <span className="text-xs text-ink-400">{formatDate(r.created_at)}</span>
            <Badge tone={r.status === 'open' ? 'amber' : 'green'}>{r.status === 'open' ? 'En cours' : 'Traité'}</Badge>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Settings() {
  const { profile, signOut } = useAuth();
  const router = useRouter();
  if (!profile) return null;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-ink-900">Paramètres</h1>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Messages de l’équipe</h2>
        <NoticesList userId={profile.id} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">La charte</h2>
        <ul className="space-y-1 text-sm text-ink-700">
          {CHARTER.map((c) => (
            <li key={c.title}>
              <strong>{c.title}</strong> : {c.text}
            </li>
          ))}
        </ul>
        <Link href="/charte" className="inline-block text-sm font-semibold text-plum-700 hover:underline">
          Lire la charte complète
        </Link>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold">Application</h2>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink-800">Thème</p>
          <ThemePicker />
          <p className="text-xs text-ink-500">
            « Automatique » suit le réglage clair ou sombre de ton appareil. « Clair » et « Sombre » sont retenus sur ton compte, sur tous tes appareils.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink-800">Installation</p>
          <InstallButton variant="secondary" showInstalled />
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Notifications</h2>
        <PushToggle userId={profile.id} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Personnes bloquées</h2>
        <Blocked />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Mes signalements</h2>
        <MyReports userId={profile.id} />
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">Mes données (RGPD)</h2>
        <p className="text-sm text-ink-600">Télécharge une copie de toutes tes données, ou supprime ton compte et tout son contenu.</p>
        <AccountData />
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href="/charte" className="text-plum-700 hover:underline">Charte</Link>
          <Link href="/cgu" className="text-plum-700 hover:underline">CGU</Link>
          <Link href="/confidentialite" className="text-plum-700 hover:underline">Confidentialité</Link>
          <Link href="/mentions-legales" className="text-plum-700 hover:underline">Mentions légales</Link>
        </div>
        <Button variant="secondary" onClick={() => signOut().then(() => router.replace('/'))}>
          Se déconnecter
        </Button>
        <p>
          <AppVersion />
        </p>
      </Card>
    </div>
  );
}
