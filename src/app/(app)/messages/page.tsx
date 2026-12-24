'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Avatar, EmptyState, Spinner, VerifiedBadge } from '@/components/ui';
import { timeAgo } from '@/lib/labels';
import { call } from '@/lib/api';
import type { MatchRow } from '@/lib/types';

export default function Messages() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<MatchRow[] | null>(null);

  useEffect(() => {
    // Actualisation régulière (toutes les 10 s quand l'onglet est visible)
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      const r = await call<MatchRow[]>('matches').catch(() => null);
      if (r) setRows(r);
    };
    void load();
    const t = setInterval(load, 10_000);
    document.addEventListener('visibilitychange', load);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);

  if (!rows) return <Spinner />;

  const fresh = rows.filter((r) => !r.last_message);
  const convos = rows.filter((r) => r.last_message);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-ink-900">Messages</h1>
      {!rows.length && (
        <EmptyState title="Pas encore de match">
          Quand une personne qui te plaît montre aussi son intérêt, vous pourrez vous écrire ici.{' '}
          <Link href="/decouvrir" className="font-semibold text-plum-700 underline">
            Découvrir des profils
          </Link>
        </EmptyState>
      )}

      {fresh.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-400">Nouveaux matchs</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {fresh.map((r) => (
              <Link key={r.match_id} href={`/messages/${r.match_id}`} className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center">
                <div className="rounded-full ring-2 ring-rose-400 ring-offset-2">
                  <Avatar path={r.photo_path} name={r.display_name} size={64} />
                </div>
                <span className="w-full truncate text-xs font-semibold text-ink-800">{r.display_name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {convos.length > 0 && (
        <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface">
          {convos.map((r) => (
            <li key={r.match_id}>
              <Link href={`/messages/${r.match_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-plum-50/50">
                <Avatar path={r.photo_path} name={r.display_name} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`truncate ${r.unread ? 'font-bold text-ink-900' : 'font-semibold text-ink-800'}`}>{r.display_name}</span>
                    {r.verified && <VerifiedBadge />}
                    <span className="ml-auto shrink-0 text-xs text-ink-400">{r.last_message_at && timeAgo(r.last_message_at)}</span>
                  </div>
                  <p className={`truncate text-sm ${r.unread ? 'font-semibold text-ink-800' : 'text-ink-500'}`}>
                    {r.last_sender_id === profile?.id ? 'Toi : ' : ''}
                    {r.last_message}
                  </p>
                </div>
                {r.unread > 0 && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">{r.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
