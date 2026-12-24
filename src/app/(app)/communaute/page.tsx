'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Feed } from '@/components/Community';
import { Chip } from '@/components/ui';
import { call } from '@/lib/api';
import type { Group } from '@/lib/types';

export default function CommunityPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<'fil' | 'groupes'>('fil');
  const [groups, setGroups] = useState<Group[]>([]);
  const [mine, setMine] = useState<string[]>([]);

  useEffect(() => {
    if (!profile) return;
    call<{ groups: Group[]; mine: string[] }>('groups')
      .then((r) => {
        setGroups(r.groups);
        setMine(r.mine);
      })
      .catch(() => {});
  }, [profile]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Communauté</h1>
        <p className="text-sm text-ink-500">Un espace d’échange bienveillant, réservé aux membres validé·es.</p>
      </div>
      <div className="flex gap-2">
        <Chip active={tab === 'fil'} onClick={() => setTab('fil')}>
          Fil d’actualité
        </Chip>
        <Chip active={tab === 'groupes'} onClick={() => setTab('groupes')}>
          Groupes
        </Chip>
      </div>
      {tab === 'fil' ? (
        <Feed groups={groups} />
      ) : (
        <div className="space-y-6">
          {(['theme', 'region'] as const).map((kind) => (
            <section key={kind}>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-400">{kind === 'theme' ? 'Thèmes' : 'Régions'}</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {groups
                  .filter((g) => g.kind === kind)
                  .map((g) => (
                    <li key={g.id}>
                      <Link href={`/communaute/${g.slug}`} className="block h-full rounded-2xl border border-ink-100 bg-surface p-4 hover:border-plum-200">
                        <p className="font-semibold text-ink-900">
                          {g.name} {mine.includes(g.id) && <span className="text-xs font-semibold text-plum-600">· membre</span>}
                        </p>
                        <p className="mt-1 text-sm text-ink-500">{g.description}</p>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
