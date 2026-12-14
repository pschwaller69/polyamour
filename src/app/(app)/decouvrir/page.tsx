'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { toggle } from '@/components/ProfileFields';
import { Alert, Button, ButtonLink, Card, Chip, EmptyState, Modal, PrivateImage, Spinner, VerifiedBadge } from '@/components/ui';
import { GENDERS, label, LOOKING_FOR, SITUATIONS, STYLES } from '@/lib/labels';
import { call, errorMessage } from '@/lib/api';
import type { DiscoverRow } from '@/lib/types';

export default function Discover() {
  const { profile, refresh } = useAuth();
  const [km, setKm] = useState(profile?.pref_distance_km ?? 50);
  const [minAge, setMinAge] = useState(profile?.pref_min_age ?? 18);
  const [maxAge, setMaxAge] = useState(profile?.pref_max_age ?? 99);
  const [lookingFor, setLookingFor] = useState<string[]>(profile?.pref_looking_for ?? []);
  const [situation, setSituation] = useState<string>(profile?.pref_situation ?? '');
  const [genders, setGenders] = useState<string[]>(profile?.pref_genders ?? []);
  const [showFilters, setShowFilters] = useState(false);
  const [list, setList] = useState<DiscoverRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<{ id: string; name: string } | null>(null);
  const [synced, setSynced] = useState(!!profile);

  // Le profil peut arriver après le premier affichage : on reprend alors les préférences enregistrées.
  useEffect(() => {
    if (profile && !synced) {
      setKm(profile.pref_distance_km);
      setMinAge(profile.pref_min_age);
      setMaxAge(profile.pref_max_age);
      setLookingFor(profile.pref_looking_for ?? []);
      setSituation(profile.pref_situation ?? '');
      setGenders(profile.pref_genders ?? []);
      setSynced(true);
    }
  }, [profile, synced]);

  const load = useCallback(async () => {
    setError(null);
    try {
      setList(
        await call<DiscoverRow[]>('discover', {
          max_km: km,
          min_age: minAge,
          max_age: maxAge,
          looking_for: lookingFor.length ? lookingFor : null,
          situation: situation || null,
          genders: genders.length ? genders : null,
          limit: 30,
        }),
      );
    } catch (e) {
      setError(errorMessage(e));
      setList([]);
    }
  }, [km, minAge, maxAge, lookingFor, situation, genders]);

  useEffect(() => {
    if (profile?.match_enabled) void load();
  }, [load, profile?.match_enabled]);

  const saveFilters = async () => {
    setShowFilters(false);
    if (profile) {
      await call('setPreferences', {
        pref_distance_km: km,
        pref_min_age: minAge,
        pref_max_age: maxAge,
        pref_looking_for: lookingFor,
        pref_genders: genders,
        pref_situation: situation || null,
      }).catch(() => {});
      await refresh();
    }
    setList(null);
    await load();
  };

  const current = list?.[0];

  const act = async (kind: 'like' | 'pass') => {
    if (!current || !profile) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === 'like') {
        const r = await call<{ matched: boolean; match_id: string | null }>('like', { id: current.id });
        if (r.matched && r.match_id) setMatch({ id: r.match_id, name: current.display_name });
      } else {
        await call('pass', { id: current.id });
      }
      setList((l) => (l ? l.slice(1) : l));
      if ((list?.length ?? 0) <= 2) void load();
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  };

  if (!profile) return <Spinner />;

  if (!profile.match_enabled) {
    return (
      <Card className="space-y-3 text-center">
        <h1 className="text-xl font-bold">Les rencontres sont désactivées</h1>
        <p className="text-ink-600">Tu participes uniquement à la communauté. Tu peux activer les rencontres à tout moment.</p>
        <Button
          onClick={async () => {
            await call('setPreferences', { match_enabled: true }).catch(() => {});
            await refresh();
          }}
        >
          Activer les rencontres
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Découvrir</h1>
          <p className="text-sm text-ink-500">
            {km ? `À moins de ${km} km de ${profile.city}` : 'Sans limite de distance'} · {minAge} à {maxAge} ans
          </p>
        </div>
        <Button variant="secondary" onClick={() => setShowFilters(true)}>
          Filtres
        </Button>
      </div>

      {profile.hidden && <Alert kind="info">Mode invisible activé : tu peux découvrir des profils, mais le tien n’apparaît pas.</Alert>}
      {error && <Alert kind="error">{error}</Alert>}

      {list === null ? (
        <Spinner />
      ) : !current ? (
        <EmptyState title="Personne de nouveau pour l’instant">
          Élargis la distance ou la tranche d’âge, ou reviens plus tard : de nouveaux profils sont validés chaque jour.
          <div className="mt-4 flex justify-center gap-3">
            <Button variant="secondary" onClick={() => setShowFilters(true)}>
              Modifier les filtres
            </Button>
            <ButtonLink href="/communaute">Aller à la communauté</ButtonLink>
          </div>
        </EmptyState>
      ) : (
        <article className="overflow-hidden rounded-3xl border border-ink-100 bg-surface shadow-sm">
          <Link href={`/membre/${current.id}`} className="block">
            <div className="grid sm:grid-cols-[240px_1fr]">
              <PrivateImage path={current.photo_path} alt={`Photo de ${current.display_name}`} className="aspect-[4/5] w-full sm:h-full" />
              <div className="space-y-3 p-5">
                <div>
                  <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-ink-900">
                    {current.display_name}, {current.age}
                    {current.verified && <VerifiedBadge />}
                  </h2>
                  <p className="text-sm text-ink-500">
                    {current.city} · à {current.distance_km <= 5 ? 'moins de 5' : `environ ${current.distance_km}`} km
                    {current.pronouns ? ` · ${current.pronouns}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Chip>{label(GENDERS, current.gender)}</Chip>
                  <Chip>{label(SITUATIONS, current.relationship_status)}</Chip>
                  {current.looking_for.map((l) => (
                    <Chip key={l}>{label(LOOKING_FOR, l)}</Chip>
                  ))}
                  {current.relationship_style.slice(0, 2).map((s) => (
                    <Chip key={s}>{label(STYLES, s)}</Chip>
                  ))}
                </div>
                <p className="line-clamp-6 whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{current.bio}</p>
                <p className="text-sm font-semibold text-plum-700">Voir le profil complet →</p>
              </div>
            </div>
          </Link>
          <div className="flex gap-3 border-t border-ink-100 p-4">
            <Button variant="secondary" onClick={() => act('pass')} disabled={busy} className="flex-1">
              Passer
            </Button>
            <Button onClick={() => act('like')} disabled={busy} className="flex-1">
              ♥ Ça me plaît
            </Button>
          </div>
        </article>
      )}

      <Modal open={showFilters} onClose={() => void saveFilters()} title="Filtres">
        <div className="space-y-5">
          <div>
            <label className="text-sm font-semibold text-ink-800" htmlFor="km">
              Distance : {km ? `${km} km` : 'sans limite'}
            </label>
            <input
              id="km"
              type="range"
              min={5}
              max={200}
              step={5}
              value={km || 200}
              disabled={!km}
              onChange={(e) => setKm(Number(e.target.value))}
              className="w-full accent-plum-700 disabled:opacity-40"
            />
            <label className="mt-2 flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={!km} onChange={(e) => setKm(e.target.checked ? 0 : 50)} className="accent-plum-700" />
              Sans limite de distance (pour les personnes très mobiles)
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="text-sm font-semibold text-ink-800">
              Âge minimum
              <input type="number" min={18} max={99} value={minAge} onChange={(e) => setMinAge(Math.max(18, Math.min(Number(e.target.value), maxAge)))} className="mt-1 w-full rounded-xl border border-ink-200 px-3 py-2" />
            </label>
            <label className="text-sm font-semibold text-ink-800">
              Âge maximum
              <input type="number" min={18} max={99} value={maxAge} onChange={(e) => setMaxAge(Math.min(99, Math.max(Number(e.target.value), minAge)))} className="mt-1 w-full rounded-xl border border-ink-200 px-3 py-2" />
            </label>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink-800">Ce que la personne cherche</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(LOOKING_FOR).map(([k, v]) => (
                <Chip key={k} active={lookingFor.includes(k)} onClick={() => setLookingFor((x) => toggle(x, k))}>
                  {v}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink-800">Situation</p>
            <div className="flex flex-wrap gap-2">
              <Chip active={!situation} onClick={() => setSituation('')}>
                Peu importe
              </Chip>
              {Object.entries(SITUATIONS).map(([k, v]) => (
                <Chip key={k} active={situation === k} onClick={() => setSituation(k)}>
                  {v}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink-800">Genre</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(GENDERS).map(([k, v]) => (
                <Chip key={k} active={genders.includes(k)} onClick={() => setGenders((x) => toggle(x, k))}>
                  {v}
                </Chip>
              ))}
            </div>
          </div>
          <Button onClick={saveFilters} className="w-full">
            Appliquer
          </Button>
        </div>
      </Modal>

      <Modal open={!!match} onClose={() => setMatch(null)} title="C’est un match !">
        <div className="space-y-4 text-center">
          <p className="text-ink-700">{match?.name} et toi vous plaisez mutuellement. Prends le temps de faire connaissance, avec respect et sans précipitation.</p>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setMatch(null)} className="flex-1">
              Continuer
            </Button>
            <ButtonLink href={`/messages/${match?.id}`} className="flex-1">
              Écrire un message
            </ButtonLink>
          </div>
        </div>
      </Modal>
    </div>
  );
}
