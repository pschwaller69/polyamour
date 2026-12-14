'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { PhotoStrip, ProfileDossier } from '@/components/ModTools';
import { Alert, Badge, Button, Card, Chip, EmptyState, inputClass, Spinner } from '@/components/ui';
import { formatDate, label, NOTICE_LABELS, REPORT_REASONS, SEVERITY, STATUS_LABELS } from '@/lib/labels';
import { fileUrl } from '@/lib/photos';
import { call, errorMessage } from '@/lib/api';
import type { Notice, Photo, Profile, Report } from '@/lib/types';

type Tab = 'profiles' | 'flagged' | 'photos' | 'verifications' | 'reports' | 'appeals' | 'members' | 'log';
const TABS: { id: Tab; label: string }[] = [
  { id: 'profiles', label: 'Inscriptions' },
  { id: 'flagged', label: 'Signaux auto' },
  { id: 'photos', label: 'Photos' },
  { id: 'verifications', label: 'Vérifications' },
  { id: 'reports', label: 'Signalements' },
  { id: 'appeals', label: 'Recours' },
  { id: 'members', label: 'Membres' },
  { id: 'log', label: 'Journal' },
];

function useRun(onDone: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, run };
}

function ProfileQueue({ flagged, onChange }: { flagged: boolean; onChange: () => void }) {
  const [rows, setRows] = useState<{ p: Profile; photos: Photo[] }[] | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const r = await call<{ profiles: Profile[]; photos: Photo[] }>('modProfiles', { flagged }).catch(() => ({ profiles: [], photos: [] }));
    setRows(r.profiles.map((p) => ({ p, photos: r.photos.filter((x) => x.user_id === p.id) })));
  }, [flagged]);
  useEffect(() => {
    void load();
  }, [load]);
  const { error, busy, run } = useRun(() => {
    void load();
    onChange();
  });

  if (!rows) return <Spinner />;
  if (!rows.length) return <EmptyState title={flagged ? 'Aucun profil actif signalé automatiquement' : 'Aucune inscription en attente'} />;

  return (
    <div className="space-y-4">
      {error && <Alert kind="error">{error}</Alert>}
      {rows.map(({ p, photos }) => (
        <Card key={p.id} className="space-y-4">
          <ProfileDossier p={p} photos={photos} />
          <p className="text-xs text-ink-400">
            {flagged ? `Signal automatique le ${formatDate(p.auto_flagged_at!)}` : `Soumis le ${p.submitted_at ? formatDate(p.submitted_at) : '—'}`}
          </p>
          <textarea
            className={inputClass}
            rows={2}
            placeholder="Message au membre (obligatoire pour un complément ou un refus)"
            value={msg[p.id] ?? ''}
            onChange={(e) => setMsg((m) => ({ ...m, [p.id]: e.target.value }))}
          />
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => run(async () => call('modReviewProfile', { user: p.id, decision: 'approve', message: msg[p.id] || null }))}>
              {flagged ? 'RAS, retirer le signal' : 'Valider le profil et ses photos'}
            </Button>
            {!flagged && (
              <>
                <Button variant="secondary" disabled={busy} onClick={() => run(async () => call('modReviewProfile', { user: p.id, decision: 'needs_info', message: msg[p.id] ?? '' }))}>
                  Demander un complément
                </Button>
                <Button variant="danger" disabled={busy} onClick={() => run(async () => call('modReviewProfile', { user: p.id, decision: 'refuse', message: msg[p.id] ?? '' }))}>
                  Refuser
                </Button>
              </>
            )}
            {flagged && (
              <Link href={`/moderation/membre/${p.id}`} className="self-center text-sm font-semibold text-plum-700 hover:underline">
                Ouvrir le dossier pour sanctionner →
              </Link>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

const PHOTO_REASONS = [
  'Photo suggestive ou dénudée : seules les photos habillées sont acceptées.',
  'Visage non visible : au moins une photo doit montrer clairement ton visage.',
  'Photo qui ne semble pas être la tienne.',
  'Photo contenant des coordonnées ou un texte publicitaire.',
];

function PhotoQueue({ onChange }: { onChange: () => void }) {
  const [rows, setRows] = useState<(Photo & { name: string })[] | null>(null);
  const [reason, setReason] = useState(PHOTO_REASONS[0]);
  const load = useCallback(async () => {
    const list = await call<(Photo & { display_name: string })[]>('modPhotos').catch(() => []);
    setRows(list.map((x) => ({ ...x, name: x.display_name })));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const { error, busy, run } = useRun(() => {
    void load();
    onChange();
  });

  if (!rows) return <Spinner />;
  if (!rows.length) return <EmptyState title="Aucune photo à valider">Les photos des nouvelles inscriptions sont validées avec le profil.</EmptyState>;
  return (
    <div className="space-y-4">
      <label className="block text-sm">
        <span className="font-semibold text-ink-700">Motif en cas de refus</span>
        <select className={`${inputClass} mt-1`} value={reason} onChange={(e) => setReason(e.target.value)}>
          {PHOTO_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      {error && <Alert kind="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        {rows.map((ph) => (
          <Card key={ph.id} className="space-y-3">
            <Link href={`/moderation/membre/${ph.user_id}`} className="font-semibold hover:underline">
              {ph.name}
            </Link>
            <PhotoStrip photos={[ph]} />
            <div className="flex gap-2">
              <Button disabled={busy} onClick={() => run(async () => call('modReviewPhoto', { id: ph.id, approve: true }))}>
                Valider
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    return call('modReviewPhoto', { id: ph.id, approve: false, reason: reason });
                  })
                }
              >
                Refuser
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function VerificationQueue({ onChange }: { onChange: () => void }) {
  const [rows, setRows] = useState<{ id: string; user_id: string; gesture: string; path: string; name: string; photos: Photo[] }[] | null>(null);
  const load = useCallback(async () => {
    const r = await call<{ requests: { id: string; user_id: string; gesture: string; path: string; display_name: string }[]; photos: Photo[] }>('modVerifications').catch(
      () => ({ requests: [], photos: [] }),
    );
    setRows(r.requests.map((x) => ({ ...x, name: x.display_name, photos: r.photos.filter((p) => p.user_id === x.user_id) })));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const { error, busy, run } = useRun(() => {
    void load();
    onChange();
  });
  const decide = (id: string, approve: boolean) =>
    run(() => call('modReviewVerification', { id, approve, message: approve ? null : 'Le selfie ne correspond pas aux photos ou au geste demandé.' }));

  if (!rows) return <Spinner />;
  if (!rows.length) return <EmptyState title="Aucune vérification en attente" />;
  return (
    <div className="space-y-4">
      {error && <Alert kind="error">{error}</Alert>}
      {rows.map((r) => (
        <Card key={r.id} className="space-y-3">
          <p className="font-semibold">
            {r.name} · geste demandé : <span className="text-plum-700">{r.gesture}</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
            <div>
              <p className="mb-1 text-xs font-semibold text-ink-500">Selfie</p>
              <PhotoStrip photos={[{ id: r.id, path: r.path }]} bucket="verifications" />
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold text-ink-500">Photos du profil</p>
              <PhotoStrip photos={r.photos} />
            </div>
          </div>
          <p className="text-xs text-ink-500">Le selfie est supprimé dès ta décision.</p>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => decide(r.id, true)}>
              C’est bien la même personne
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => decide(r.id, false)}>
              Refuser
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function Snapshot({ report }: { report: Report }) {
  const s = report.snapshot as Record<string, unknown>;
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    const path = (s.path ?? s.image_path) as string | undefined;
    if (path) setImg(fileUrl(report.target_type === 'post' ? 'community' : 'photos', path));
  }, [s, report.target_type]);
  const convo = (s.conversation as { from: string; body: string; at: string }[] | undefined) ?? [];
  return (
    <div className="space-y-2 rounded-xl bg-ink-50 p-3 text-sm">
      {typeof s.body === 'string' && <p className="whitespace-pre-line text-ink-800">« {s.body} »</p>}
      {typeof s.bio === 'string' && <p className="whitespace-pre-line text-ink-800">Présentation : {s.bio}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img && <img src={img} alt="" className="max-h-60 rounded-lg" />}
      {convo.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-ink-600">Conversation jointe ({convo.length} messages)</summary>
          <ul className="mt-2 space-y-1">
            {convo.map((m, i) => (
              <li key={i} className={m.from === 'signale' ? 'text-red-800' : 'text-ink-600'}>
                <strong>{m.from === 'signale' ? 'Personne signalée' : 'Signalant·e'} :</strong> {m.body}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function ReportQueue({ onChange }: { onChange: () => void }) {
  const [rows, setRows] = useState<(Report & { target_name: string })[] | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [days, setDays] = useState<Record<string, number>>({});
  const load = useCallback(async () => {
    const list = await call<(Report & { target_name: string | null })[]>('modReports').catch(() => []);
    setRows(list.map((r) => ({ ...r, target_name: r.target_name ?? 'Compte supprimé' })));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const { error, busy, run } = useRun(() => {
    void load();
    onChange();
  });

  if (!rows) return <Spinner />;
  if (!rows.length) return <EmptyState title="Aucun signalement ouvert">Objectif : cas graves sous 24 h, autres sous 72 h.</EmptyState>;
  return (
    <div className="space-y-4">
      {error && <Alert kind="error">{error}</Alert>}
      {rows.map((r) => {
        const m = msg[r.id] ?? '';
        const age = (Date.now() - new Date(r.created_at).getTime()) / 3600000;
        const late = (r.severity >= 3 && age > 24) || age > 72;
        return (
          <Card key={r.id} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={r.severity >= 3 ? 'red' : r.severity === 2 ? 'amber' : 'gray'}>{SEVERITY[r.severity]}</Badge>
              <span className="font-semibold">{REPORT_REASONS[r.reason] ?? r.reason}</span>
              <span className="text-sm text-ink-500">
                sur {({ profile: 'un profil', photo: 'une photo', message: 'un message', post: 'une publication', comment: 'un commentaire' } as const)[r.target_type]} de{' '}
                {r.target_user_id ? (
                  <Link href={`/moderation/membre/${r.target_user_id}`} className="font-semibold text-plum-700 hover:underline">
                    {r.target_name}
                  </Link>
                ) : (
                  r.target_name
                )}
              </span>
              <span className={`ml-auto text-xs ${late ? 'font-bold text-red-600' : 'text-ink-400'}`}>{formatDate(r.created_at)}</span>
            </div>
            {r.details && <p className="text-sm text-ink-700">Précisions : {r.details}</p>}
            <Snapshot report={r} />
            <textarea
              className={inputClass}
              rows={2}
              placeholder="Motivation de la décision, envoyée au membre concerné (obligatoire sauf classement)"
              value={m}
              onChange={(e) => setMsg((x) => ({ ...x, [r.id]: e.target.value }))}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" disabled={busy} onClick={() => run(async () => call('modResolveReport', { id: r.id, status: 'dismissed', resolution: m || 'Classé sans suite' }))}>
                Classer sans suite
              </Button>
              {r.target_type !== 'profile' && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      return call('modRemoveContent', { type: r.target_type, id: r.target_id, message: m, report: r.id });
                    })
                  }
                >
                  Retirer le contenu
                </Button>
              )}
              {r.target_user_id && (
                <>
                  <Button variant="secondary" disabled={busy} onClick={() => run(async () => call('modSanction', { user: r.target_user_id, kind: 'avertissement', message: m, report: r.id }))}>
                    Avertir
                  </Button>
                  <span className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={days[r.id] ?? 7}
                      onChange={(e) => setDays((x) => ({ ...x, [r.id]: Number(e.target.value) }))}
                      className="w-16 rounded-lg border border-ink-200 px-2 py-2 text-sm"
                      aria-label="Durée de suspension en jours"
                    />
                    <Button variant="secondary" disabled={busy} onClick={() => run(async () => call('modSanction', { user: r.target_user_id, kind: 'suspension', message: m, days: days[r.id] ?? 7, report: r.id }))}>
                      Suspendre
                    </Button>
                  </span>
                  <Button variant="danger" disabled={busy} onClick={() => run(async () => call('modSanction', { user: r.target_user_id, kind: 'bannissement', message: m, report: r.id }))}>
                    Bannir
                  </Button>
                </>
              )}
            </div>
            {r.severity === 4 && (
              <Alert kind="warning">
                Cas très grave : bannissement immédiat et signalement aux autorités sur{' '}
                <a className="underline" href="https://www.internet-signalement.gouv.fr" target="_blank" rel="noreferrer">
                  Pharos
                </a>
                . Conserve la capture du signalement.
              </Alert>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function AppealQueue({ onChange }: { onChange: () => void }) {
  const [rows, setRows] = useState<(Notice & { name: string })[] | null>(null);
  const [answer, setAnswer] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const list = await call<(Notice & { display_name: string })[]>('modAppeals').catch(() => []);
    setRows(list.map((n) => ({ ...n, name: n.display_name })));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const { error, busy, run } = useRun(() => {
    void load();
    onChange();
  });
  if (!rows) return <Spinner />;
  if (!rows.length) return <EmptyState title="Aucun recours en attente" />;
  return (
    <div className="space-y-4">
      <Alert kind="info">Dans l’idéal, un recours est examiné par une autre personne que celle qui a pris la décision.</Alert>
      {error && <Alert kind="error">{error}</Alert>}
      {rows.map((n) => (
        <Card key={n.id} className="space-y-3">
          <p className="font-semibold">
            <Link href={`/moderation/membre/${n.user_id}`} className="hover:underline">
              {n.name}
            </Link>{' '}
            conteste : {label(NOTICE_LABELS, n.kind)}
          </p>
          <p className="text-sm text-ink-600">Décision : {n.message}</p>
          <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-800">Recours : {n.appeal}</p>
          <textarea className={inputClass} rows={2} placeholder="Réponse motivée" value={answer[n.id] ?? ''} onChange={(e) => setAnswer((a) => ({ ...a, [n.id]: e.target.value }))} />
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => run(async () => call('modAnswerAppeal', { id: n.id, accept: true, answer: answer[n.id] ?? '' }))}>
              Accepter (lève la mesure)
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => run(async () => call('modAnswerAppeal', { id: n.id, accept: false, answer: answer[n.id] ?? '' }))}>
              Maintenir la décision
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function Members() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<{ id: string; display_name: string; age: number; city: string; status: string; role: string; verified: boolean; reports: number; created_at: string }[]>([]);
  useEffect(() => {
    const t = setTimeout(() => {
      call<typeof rows>('modSearch', { query: q, status: status || null })
        .then(setRows)
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [q, status]);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input className={inputClass} placeholder="Pseudo ou ville" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="rounded-xl border border-ink-200 bg-surface px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tous</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-surface">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/moderation/membre/${r.id}`} className="flex flex-wrap items-center gap-2 px-4 py-3 hover:bg-ink-50">
              <span className="font-semibold">{r.display_name}</span>
              <span className="text-sm text-ink-500">
                {r.age} ans · {r.city}
              </span>
              {r.role !== 'member' && <Badge>{r.role === 'admin' ? 'Admin' : 'Modération'}</Badge>}
              {r.verified && <Badge tone="green">Vérifié</Badge>}
              <span className="ml-auto flex items-center gap-2">
                {r.reports > 0 && <Badge tone="red">{r.reports} signalement(s)</Badge>}
                <Badge tone={r.status === 'active' ? 'green' : ['banned', 'refused', 'suspended'].includes(r.status) ? 'red' : 'amber'}>{STATUS_LABELS[r.status]}</Badge>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Log() {
  const [rows, setRows] = useState<{ id: number; action: string; note: string | null; created_at: string; moderator_id: string | null; target_user_id: string | null }[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      const list = await call<(NonNullable<typeof rows>[number] & { moderator_name: string | null; target_name: string | null })[]>('modLog').catch(() => []);
      const n: Record<string, string> = {};
      for (const r of list) {
        if (r.moderator_id && r.moderator_name) n[r.moderator_id] = r.moderator_name;
        if (r.target_user_id && r.target_name) n[r.target_user_id] = r.target_name;
      }
      setNames(n);
      setRows(list);
    })();
  }, []);
  if (!rows) return <Spinner />;
  return (
    <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-surface text-sm">
      {rows.map((r) => (
        <li key={r.id} className="px-4 py-2.5">
          <span className="text-xs text-ink-400">{formatDate(r.created_at)}</span> · <strong>{names[r.moderator_id ?? ''] ?? '—'}</strong> · {r.action.replace(/_/g, ' ')}
          {r.target_user_id && (
            <>
              {' '}
              ·{' '}
              <Link href={`/moderation/membre/${r.target_user_id}`} className="text-plum-700 hover:underline">
                {names[r.target_user_id] ?? 'membre'}
              </Link>
            </>
          )}
          {r.note && <p className="text-ink-600">{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function Moderation() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>('profiles');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const loadCounts = useCallback(() => {
    call<Record<string, number>>('modCounts')
      .then(setCounts)
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  if (!profile) return null;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Espace modération</h1>
        <p className="text-sm text-ink-500">Chaque décision est motivée, envoyée au membre et inscrite au journal. Aucune sanction n’est automatique.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Chip key={t.id} active={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            {counts[t.id] ? ` (${counts[t.id]})` : ''}
          </Chip>
        ))}
      </div>
      {tab === 'profiles' && <ProfileQueue flagged={false} onChange={loadCounts} />}
      {tab === 'flagged' && <ProfileQueue flagged onChange={loadCounts} />}
      {tab === 'photos' && <PhotoQueue onChange={loadCounts} />}
      {tab === 'verifications' && <VerificationQueue onChange={loadCounts} />}
      {tab === 'reports' && <ReportQueue onChange={loadCounts} />}
      {tab === 'appeals' && <AppealQueue onChange={loadCounts} />}
      {tab === 'members' && <Members />}
      {tab === 'log' && <Log />}
    </div>
  );
}
