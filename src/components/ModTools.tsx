'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { signedUrls } from '@/lib/photos';
import { EXPERIENCES, FLAGS, GENDERS, label, LOOKING_FOR, ORIENTATIONS, SITUATIONS, STYLES } from '@/lib/labels';
import type { Photo, Profile } from '@/lib/types';
import { Badge, Chip } from './ui';

export function PhotoStrip({ photos, bucket = 'photos' }: { photos: { id: string; path: string; status?: string }[]; bucket?: 'photos' | 'verifications' }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    signedUrls(bucket, photos.map((p) => p.path)).then(setUrls);
  }, [photos, bucket]);
  return (
    <div className="flex gap-2 overflow-x-auto">
      {photos.map((p) => (
        <a key={p.id} href={urls[p.path]} target="_blank" rel="noreferrer" className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {urls[p.path] ? <img src={urls[p.path]} alt="" className="h-40 w-32 rounded-xl object-cover" /> : <div className="h-40 w-32 rounded-xl bg-ink-100" />}
          {p.status && p.status !== 'approved' && (
            <span className="absolute left-1 top-1">
              <Badge tone={p.status === 'pending' ? 'amber' : 'red'}>{p.status === 'pending' ? 'À valider' : 'Refusée'}</Badge>
            </span>
          )}
        </a>
      ))}
    </div>
  );
}

function age(birthdate: string) {
  const b = new Date(birthdate);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

export function ProfileDossier({ p, photos }: { p: Profile; photos: Photo[] }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/moderation/membre/${p.id}`} className="text-lg font-bold text-ink-900 hover:underline">
          {p.display_name}, {age(p.birthdate)} ans
        </Link>
        <span className="text-sm text-ink-500">
          {label(GENDERS, p.gender)}
          {p.orientation ? ` · ${label(ORIENTATIONS, p.orientation)}` : ''} · {p.city} ({p.country})
        </span>
      </div>
      {p.review_flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {p.review_flags.map((f) => (
            <Badge key={f} tone="red">
              ⚑ {label(FLAGS, f)}
            </Badge>
          ))}
        </div>
      )}
      <PhotoStrip photos={photos} />
      <div className="flex flex-wrap gap-1.5">
        <Chip>
          {label(SITUATIONS, p.relationship_status)}
          {p.relationship_status === 'en_relation' ? ` (${p.partners_count}, au courant : ${p.partners_informed})` : ''}
        </Chip>
        <Chip>{label(EXPERIENCES, p.experience)}</Chip>
        {p.looking_for.map((l) => (
          <Chip key={l}>{label(LOOKING_FOR, l)}</Chip>
        ))}
        {p.relationship_style.map((s) => (
          <Chip key={s}>{label(STYLES, s)}</Chip>
        ))}
      </div>
      <dl className="space-y-3 text-sm">
        <div>
          <dt className="font-semibold text-ink-500">Présentation</dt>
          <dd className="whitespace-pre-line text-ink-800">{p.bio || '—'}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink-500">Rapport au polyamour (motivation)</dt>
          <dd className="whitespace-pre-line text-ink-800">{p.motivation || '—'}</dd>
        </div>
        <div>
          <dt className="font-semibold text-ink-500">Mise en situation : un match ne veut pas aller plus loin</dt>
          <dd className="whitespace-pre-line text-ink-800">{p.scenario_answer || '—'}</dd>
        </div>
        {p.boundaries && (
          <div>
            <dt className="font-semibold text-ink-500">Limites et besoins</dt>
            <dd className="whitespace-pre-line text-ink-800">{p.boundaries}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
