'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { PhotoManager, VerificationPanel } from '@/components/PhotoManager';
import { draftFromProfile, draftProblems, draftToRow, IdentityFields, IntentionFields, type Draft } from '@/components/ProfileFields';
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, Spinner } from '@/components/ui';
import { label, PARTNER_LABELS } from '@/lib/labels';
import { errorMessage, supabase } from '@/lib/supabase';

interface LinkRow {
  id: string;
  other_id: string;
  other_name: string;
  label: string;
  status: 'pending' | 'accepted';
  incoming: boolean;
}

function Partners() {
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase().rpc('my_partner_links');
    setLinks((data as LinkRow[]) ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const accept = async (id: string) => {
    await supabase().from('partner_links').update({ status: 'accepted' }).eq('id', id);
    await load();
  };
  const remove = async (id: string) => {
    await supabase().from('partner_links').delete().eq('id', id);
    await load();
  };

  if (!links) return <Spinner />;
  if (!links.length)
    return (
      <EmptyState title="Aucun lien pour l’instant">
        Tes partenaires sont sur Polyamour ? Va sur leur profil et choisis « Nous sommes partenaires ». Le lien s’affiche une fois accepté des deux
        côtés.
      </EmptyState>
    );
  return (
    <ul className="divide-y divide-ink-100">
      {links.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center gap-3 py-3">
          <Link href={`/membre/${l.other_id}`} className="font-semibold text-ink-900 hover:underline">
            {l.other_name}
          </Link>
          <span className="text-sm text-ink-500">{label(PARTNER_LABELS, l.label)}</span>
          {l.status === 'pending' && <Badge tone="amber">{l.incoming ? 'Demande reçue' : 'En attente'}</Badge>}
          <span className="ml-auto flex gap-2">
            {l.status === 'pending' && l.incoming && <Button onClick={() => accept(l.id)}>Accepter</Button>}
            <Button variant="ghost" onClick={() => remove(l.id)}>
              {l.status === 'pending' && l.incoming ? 'Refuser' : 'Retirer'}
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function MyProfile() {
  const { profile, refresh } = useAuth();
  const [d, setD] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile && !d) setD(draftFromProfile(profile));
  }, [profile, d]);

  const set = useCallback((patch: Partial<Draft>) => {
    setSaved(false);
    setD((x) => (x ? { ...x, ...patch } : x));
  }, []);

  if (!profile || !d) return <Spinner />;

  const save = async () => {
    const p = [...draftProblems(d, 'identity'), ...draftProblems(d, 'intentions').filter((x) => !x.includes('caractères'))];
    if (p.length) return setProblems(p);
    setBusy(true);
    setProblems([]);
    const { error } = await supabase().from('profiles').update(draftToRow(d)).eq('id', profile.id);
    setBusy(false);
    if (error) return setProblems([errorMessage(error)]);
    setSaved(true);
    await refresh();
  };

  const toggleHidden = async () => {
    await supabase().from('profiles').update({ hidden: !profile.hidden }).eq('id', profile.id);
    await refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink-900">Mon profil</h1>
        <div className="flex gap-2">
          <ButtonLink href={`/membre/${profile.id}`} variant="secondary">
            Aperçu
          </ButtonLink>
          <ButtonLink href="/parametres" variant="secondary">
            Paramètres
          </ButtonLink>
        </div>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-ink-900">Mode invisible</p>
          <p className="text-sm text-ink-500">
            {profile.hidden ? 'Ton profil n’apparaît plus dans « Découvrir ». Tes matchs et la communauté restent accessibles.' : 'Masque ton profil de la découverte, sans rien supprimer.'}
          </p>
        </div>
        <Button variant={profile.hidden ? 'primary' : 'secondary'} onClick={toggleHidden}>
          {profile.hidden ? 'Redevenir visible' : 'Passer en invisible'}
        </Button>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-ink-900">Photos</h2>
        <PhotoManager userId={profile.id} />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-ink-900">Partenaires</h2>
        <Partners />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-ink-900">Vérification</h2>
        <VerificationPanel userId={profile.id} />
      </Card>

      <Card className="space-y-6">
        <h2 className="text-lg font-bold text-ink-900">Informations</h2>
        <IdentityFields d={d} set={set} lockBirthdate />
        <hr className="border-ink-100" />
        <IntentionFields d={d} set={set} showScenario={false} />
        {problems.length > 0 && (
          <Alert kind="error">
            <ul>
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Alert>
        )}
        {saved && <Alert kind="success">Profil enregistré.</Alert>}
        <Button onClick={save} disabled={busy} className="w-full">
          {busy ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </Card>
    </div>
  );
}
