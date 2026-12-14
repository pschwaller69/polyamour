'use client';
import { CitySearch } from './CitySearch';
import { Chip, Field, inputClass } from './ui';
import type { Place } from '@/lib/geo';
import { EXPERIENCES, GENDERS, LOOKING_FOR, ORIENTATIONS, STYLES } from '@/lib/labels';

export interface Draft {
  display_name: string;
  birthdate: string;
  gender: string;
  orientation: string;
  pronouns: string;
  bio: string;
  boundaries: string;
  place: Place | null;
  looking_for: string[];
  relationship_status: 'solo' | 'en_relation';
  partners_count: number;
  partners_informed: 'oui' | 'non' | 'sans_objet';
  relationship_style: string[];
  experience: string;
  scenario_answer: string;
  motivation: string;
  match_enabled: boolean;
}

export const emptyDraft: Draft = {
  display_name: '',
  birthdate: '',
  gender: '',
  orientation: '',
  pronouns: '',
  bio: '',
  boundaries: '',
  place: null,
  looking_for: [],
  relationship_status: 'solo',
  partners_count: 0,
  partners_informed: 'sans_objet',
  relationship_style: [],
  experience: 'debut',
  scenario_answer: '',
  motivation: '',
  match_enabled: true,
};

export function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

type Setter = (patch: Partial<Draft>) => void;

export function IntentionFields({ d, set, showScenario = true }: { d: Draft; set: Setter; showScenario?: boolean }) {
  return (
    <div className="space-y-6">
      <Field group label="1. Que cherches-tu sur Polyamour ?" hint="Plusieurs choix possibles. Les rencontres uniquement sexuelles n’ont pas leur place ici.">
        <div className="flex flex-wrap gap-2">
          {Object.entries(LOOKING_FOR).map(([k, v]) => (
            <Chip key={k} active={d.looking_for.includes(k)} onClick={() => set({ looking_for: toggle(d.looking_for, k) })}>
              {v}
            </Chip>
          ))}
        </div>
      </Field>

      <Field group label="2. Ta situation aujourd’hui">
        <div className="flex flex-wrap gap-2">
          <Chip active={d.relationship_status === 'solo'} onClick={() => set({ relationship_status: 'solo', partners_count: 0, partners_informed: 'sans_objet' })}>
            Seul·e
          </Chip>
          <Chip
            active={d.relationship_status === 'en_relation'}
            onClick={() => set({ relationship_status: 'en_relation', partners_count: Math.max(1, d.partners_count), partners_informed: d.partners_informed === 'sans_objet' ? 'oui' : d.partners_informed })}
          >
            En relation
          </Chip>
        </div>
      </Field>

      {d.relationship_status === 'en_relation' && (
        <div className="space-y-4 rounded-2xl bg-plum-50 p-4">
          <Field label="Avec combien de partenaires ?">
            <input
              type="number"
              min={1}
              max={20}
              className={`${inputClass} max-w-[120px]`}
              value={d.partners_count}
              onChange={(e) => set({ partners_count: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
            />
          </Field>
          <Field group label="3. Tes partenaires sont-ils au courant de ta démarche et d’accord ?">
            <div className="flex gap-2">
              <Chip active={d.partners_informed === 'oui'} onClick={() => set({ partners_informed: 'oui' })}>
                Oui
              </Chip>
              <Chip active={d.partners_informed === 'non'} onClick={() => set({ partners_informed: 'non' })}>
                Non
              </Chip>
            </div>
          </Field>
          {d.partners_informed === 'non' && (
            <p className="rounded-xl bg-surface p-3 text-sm text-ink-700">
              Polyamour repose sur l’honnêteté : on ne peut pas s’y inscrire en cachette de ses partenaires. Prends le temps d’en parler avec
              elles et eux, tu seras le ou la bienvenue ensuite.
            </p>
          )}
        </div>
      )}

      <Field group label="4. Ta façon de vivre tes relations" hint="Plusieurs choix possibles.">
        <div className="flex flex-wrap gap-2">
          {Object.entries(STYLES).map(([k, v]) => (
            <Chip key={k} active={d.relationship_style.includes(k)} onClick={() => set({ relationship_style: toggle(d.relationship_style, k) })}>
              {v}
            </Chip>
          ))}
        </div>
      </Field>

      <Field group label="5. Ton expérience du polyamour">
        <div className="flex flex-wrap gap-2">
          {Object.entries(EXPERIENCES).map(([k, v]) => (
            <Chip key={k} active={d.experience === k} onClick={() => set({ experience: k })}>
              {v}
            </Chip>
          ))}
        </div>
      </Field>

      {showScenario && (
        <>
          <Field
            label="6. Mise en situation : un match te dit qu’il ou elle ne veut pas aller plus loin. Que fais-tu ?"
            hint={`${d.scenario_answer.trim().length} / 30 caractères minimum`}
          >
            <textarea className={inputClass} rows={3} maxLength={1000} value={d.scenario_answer} onChange={(e) => set({ scenario_answer: e.target.value })} />
          </Field>
          <Field
            label="7. Raconte ton rapport au polyamour et ce que tu attends de Polyamour"
            hint={`${d.motivation.trim().length} / 150 caractères minimum. Ce texte est lu par l’équipe de modération, il n’est pas affiché sur ton profil.`}
          >
            <textarea className={inputClass} rows={6} maxLength={3000} value={d.motivation} onChange={(e) => set({ motivation: e.target.value })} />
          </Field>
        </>
      )}
    </div>
  );
}

export function IdentityFields({ d, set, lockBirthdate = false }: { d: Draft; set: Setter; lockBirthdate?: boolean }) {
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() - 18);
  return (
    <div className="space-y-5">
      <Field label="Prénom ou pseudo" hint="Pas de nom de famille, pas de coordonnées.">
        <input className={inputClass} maxLength={30} value={d.display_name} onChange={(e) => set({ display_name: e.target.value })} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Date de naissance" hint="Seul ton âge est affiché.">
          <input
            type="date"
            className={inputClass}
            max={maxDate.toISOString().slice(0, 10)}
            value={d.birthdate}
            disabled={lockBirthdate}
            onChange={(e) => set({ birthdate: e.target.value })}
          />
        </Field>
        <Field label="Pronoms (facultatif)">
          <input className={inputClass} maxLength={20} placeholder="elle, il, iel…" value={d.pronouns} onChange={(e) => set({ pronouns: e.target.value })} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Genre">
          <select className={inputClass} value={d.gender} onChange={(e) => set({ gender: e.target.value })}>
            <option value="">Choisir…</option>
            {Object.entries(GENDERS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Orientation (facultatif)">
          <select className={inputClass} value={d.orientation} onChange={(e) => set({ orientation: e.target.value })}>
            <option value="">Je préfère ne pas le dire</option>
            {Object.entries(ORIENTATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field group label="Ville" hint="Seul le centre de ta ville est utilisé pour calculer les distances, jamais ta position exacte.">
        <CitySearch value={d.place} onChange={(place) => set({ place })} />
      </Field>
      <Field label="Présentation" hint={`${d.bio.length} / 2000. Parle de toi, de ce qui te fait vibrer, de ce que tu cherches.`}>
        <textarea className={inputClass} rows={6} maxLength={2000} value={d.bio} onChange={(e) => set({ bio: e.target.value })} />
      </Field>
      <Field label="Mes limites et mes besoins (facultatif)" hint="Ce qui est important pour toi dans une relation.">
        <textarea className={inputClass} rows={3} maxLength={1000} value={d.boundaries} onChange={(e) => set({ boundaries: e.target.value })} />
      </Field>
      <label className="flex items-start gap-3 rounded-2xl border border-ink-100 p-4">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-plum-700" checked={d.match_enabled} onChange={(e) => set({ match_enabled: e.target.checked })} />
        <span>
          <span className="block text-sm font-semibold text-ink-800">Participer aux rencontres</span>
          <span className="block text-xs text-ink-500">Décoche si tu veux seulement participer à la communauté : ton profil n’apparaîtra pas dans « Découvrir ».</span>
        </span>
      </label>
    </div>
  );
}

/** Erreurs bloquantes avant soumission du dossier. */
export function draftProblems(d: Draft, step: 'intentions' | 'identity'): string[] {
  const p: string[] = [];
  if (step === 'intentions') {
    if (!d.looking_for.length) p.push('Indique ce que tu cherches.');
    if (d.relationship_status === 'en_relation' && d.partners_informed !== 'oui') p.push('Tes partenaires doivent être au courant de ta démarche.');
    if (d.scenario_answer.trim().length < 30) p.push('Réponds à la mise en situation (30 caractères minimum).');
    if (d.motivation.trim().length < 150) p.push('Ton texte sur le polyamour doit faire au moins 150 caractères.');
  } else {
    if (d.display_name.trim().length < 2) p.push('Choisis un prénom ou pseudo.');
    if (!d.birthdate) p.push('Indique ta date de naissance.');
    else {
      const b = new Date(d.birthdate);
      const limit = new Date();
      limit.setFullYear(limit.getFullYear() - 18);
      if (b > limit) p.push('Polyamour est réservé aux personnes majeures.');
    }
    if (!d.gender) p.push('Indique ton genre.');
    if (!d.place) p.push('Choisis ta ville dans la liste.');
    if (d.bio.trim().length < 50) p.push('Écris une présentation d’au moins 50 caractères.');
  }
  return p;
}

export function draftFromProfile(p: {
  display_name: string; birthdate: string; gender: string; orientation: string | null; pronouns: string | null; bio: string;
  boundaries: string; city: string; country: string; lat: number; lng: number; looking_for: string[];
  relationship_status: 'solo' | 'en_relation'; partners_count: number; partners_informed: 'oui' | 'non' | 'sans_objet';
  relationship_style: string[]; experience: string; scenario_answer: string; motivation: string; match_enabled: boolean;
}): Draft {
  return {
    display_name: p.display_name,
    birthdate: p.birthdate,
    gender: p.gender,
    orientation: p.orientation ?? '',
    pronouns: p.pronouns ?? '',
    bio: p.bio,
    boundaries: p.boundaries,
    place: { name: p.city, region: '', country: p.country, lat: p.lat, lng: p.lng },
    looking_for: p.looking_for,
    relationship_status: p.relationship_status,
    partners_count: p.partners_count,
    partners_informed: p.partners_informed,
    relationship_style: p.relationship_style,
    experience: p.experience,
    scenario_answer: p.scenario_answer,
    motivation: p.motivation,
    match_enabled: p.match_enabled,
  };
}

export function draftToRow(d: Draft) {
  return {
    display_name: d.display_name.trim(),
    birthdate: d.birthdate,
    gender: d.gender,
    orientation: d.orientation || null,
    pronouns: d.pronouns.trim() || null,
    bio: d.bio.trim(),
    boundaries: d.boundaries.trim(),
    city: d.place?.name ?? '',
    country: d.place?.country ?? 'FR',
    lat: d.place?.lat ?? 0,
    lng: d.place?.lng ?? 0,
    looking_for: d.looking_for,
    relationship_status: d.relationship_status,
    partners_count: d.relationship_status === 'solo' ? 0 : d.partners_count,
    partners_informed: d.relationship_status === 'solo' ? 'sans_objet' : d.partners_informed,
    relationship_style: d.relationship_style,
    experience: d.experience,
    scenario_answer: d.scenario_answer.trim(),
    motivation: d.motivation.trim(),
    match_enabled: d.match_enabled,
  };
}
