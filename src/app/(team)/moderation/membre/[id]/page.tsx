'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ProfileDossier } from '@/components/ModTools';
import { Alert, Badge, Button, Card, inputClass, Spinner } from '@/components/ui';
import { formatDate, label, NOTICE_LABELS, REPORT_REASONS, SEVERITY, STATUS_LABELS } from '@/lib/labels';
import { errorMessage, supabase } from '@/lib/supabase';
import type { Notice, Photo, Profile, Report } from '@/lib/types';

interface MemberFile {
  profile: Profile & { age: number };
  photos: Photo[];
  reports_received: Report[];
  reports_made: number;
  notices: Notice[];
  notes: { note: string; at: string; author: string | null }[];
  log: { action: string; note: string | null; at: string; by: string | null }[];
  stats: { likes_24h: number; matches: number; posts: number; blocked_by: number };
}

export default function MemberFilePage() {
  const { id } = useParams<{ id: string }>();
  const { profile: me } = useAuth();
  const [file, setFile] = useState<MemberFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [days, setDays] = useState(7);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase().rpc('mod_member_file', { p_user: id });
    if (error) setError(errorMessage(error));
    else setFile(data as MemberFile);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => PromiseLike<{ error: unknown }>) => {
    setBusy(true);
    setError(null);
    const { error } = await fn();
    if (error) setError(errorMessage(error));
    else {
      setMsg('');
      setNote('');
      await load();
    }
    setBusy(false);
  };

  if (!file) return error ? <Alert kind="error">{error}</Alert> : <Spinner />;
  const p = file.profile;
  const isAdmin = me?.role === 'admin';

  return (
    <div className="space-y-5">
      <Link href="/moderation" className="text-sm font-semibold text-plum-700">
        ← Espace modération
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Dossier de {p.display_name}</h1>
        <Badge tone={p.status === 'active' ? 'green' : 'amber'}>{STATUS_LABELS[p.status]}</Badge>
        {p.role !== 'member' && <Badge>{p.role}</Badge>}
        {p.verified && <Badge tone="green">Vérifié</Badge>}
      </div>
      <p className="text-sm text-ink-500">
        Inscrit·e le {formatDate(p.created_at)} · dernière visite {formatDate(p.last_seen_at)}
        {p.suspended_until ? ` · suspendu·e jusqu’au ${formatDate(p.suspended_until)}` : ''}
      </p>
      {error && <Alert kind="error">{error}</Alert>}

      <Card>
        <ProfileDossier p={p} photos={file.photos} />
      </Card>

      <Card className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
        {[
          ['Likes 24 h', file.stats.likes_24h],
          ['Matchs', file.stats.matches],
          ['Publications', file.stats.posts],
          ['Bloqué·e par', file.stats.blocked_by],
          ['Signalements faits', file.reports_made],
        ].map(([k, v]) => (
          <div key={k as string}>
            <p className="text-xl font-bold text-plum-800">{v}</p>
            <p className="text-xs text-ink-500">{k}</p>
          </div>
        ))}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Décision</h2>
        <textarea className={inputClass} rows={2} placeholder="Motivation envoyée au membre (obligatoire)" value={msg} onChange={(e) => setMsg(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => run(() => supabase().rpc('mod_sanction', { p_user: id, p_kind: 'avertissement', p_message: msg }))}>
            Avertir
          </Button>
          <input type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-16 rounded-lg border border-ink-200 px-2 py-2 text-sm" aria-label="Jours" />
          <Button variant="secondary" disabled={busy} onClick={() => run(() => supabase().rpc('mod_sanction', { p_user: id, p_kind: 'suspension', p_message: msg, p_days: days }))}>
            Suspendre {days} j
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => run(() => supabase().rpc('mod_sanction', { p_user: id, p_kind: 'bannissement', p_message: msg }))}>
            Bannir
          </Button>
          {['suspended', 'banned', 'refused'].includes(p.status) && (
            <Button disabled={busy} onClick={() => run(() => supabase().rpc('mod_lift_sanction', { p_user: id, p_message: msg || null }))}>
              Lever la mesure
            </Button>
          )}
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
            <span className="text-sm font-semibold text-ink-600">Rôle (admin) :</span>
            {(['member', 'moderator', 'admin'] as const).map((r) => (
              <Button key={r} variant={p.role === r ? 'primary' : 'secondary'} disabled={busy} onClick={() => run(() => supabase().rpc('admin_set_role', { p_user: id, p_role: r }))}>
                {r === 'member' ? 'Membre' : r === 'moderator' ? 'Modérateur·rice' : 'Admin'}
              </Button>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Notes internes (invisibles pour le membre)</h2>
        <div className="flex gap-2">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ajouter une note" />
          <Button disabled={!note.trim() || busy} onClick={() => run(() => supabase().rpc('mod_add_note', { p_user: id, p_note: note }))}>
            Ajouter
          </Button>
        </div>
        <ul className="space-y-2 text-sm">
          {file.notes.map((n, i) => (
            <li key={i} className="rounded-xl bg-amber-50 p-3">
              <p className="text-ink-800">{n.note}</p>
              <p className="text-xs text-ink-500">
                {n.author ?? '—'} · {formatDate(n.at)}
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Signalements reçus ({file.reports_received.length})</h2>
        <ul className="space-y-2 text-sm">
          {file.reports_received.map((r) => (
            <li key={r.id} className="rounded-xl border border-ink-100 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={r.severity >= 3 ? 'red' : 'amber'}>{SEVERITY[r.severity]}</Badge>
                <strong>{REPORT_REASONS[r.reason] ?? r.reason}</strong>
                <span className="text-ink-500">({r.target_type})</span>
                <Badge tone={r.status === 'open' ? 'amber' : 'gray'}>{r.status === 'open' ? 'Ouvert' : r.status === 'resolved' ? 'Traité' : 'Classé'}</Badge>
                <span className="ml-auto text-xs text-ink-400">{formatDate(r.created_at)}</span>
              </div>
              {r.details && <p className="mt-1 text-ink-700">{r.details}</p>}
              {r.resolution && <p className="mt-1 text-ink-500">Décision : {r.resolution}</p>}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Décisions envoyées</h2>
        <ul className="space-y-2 text-sm">
          {file.notices.map((n) => (
            <li key={n.id} className="rounded-xl border border-ink-100 p-3">
              <strong>{label(NOTICE_LABELS, n.kind)}</strong> · <span className="text-xs text-ink-400">{formatDate(n.created_at)}</span>
              <p className="text-ink-700">{n.message}</p>
              {n.appeal && <p className="mt-1 text-ink-500">Recours ({n.appeal_status}) : {n.appeal}</p>}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">Journal</h2>
        <ul className="space-y-1 text-sm">
          {file.log.map((l, i) => (
            <li key={i}>
              <span className="text-xs text-ink-400">{formatDate(l.at)}</span> · {l.by ?? '—'} · {l.action.replace(/_/g, ' ')}
              {l.note ? ` : ${l.note}` : ''}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
