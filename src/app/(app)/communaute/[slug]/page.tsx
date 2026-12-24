'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Feed } from '@/components/Community';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { call } from '@/lib/api';
import type { Group } from '@/lib/types';

export default function GroupPage() {
  const { slug } = useParams<{ slug: string }>();
  const { profile } = useAuth();
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [member, setMember] = useState(false);
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    if (!profile) return;
    const r = await call<{ group: Group; member: boolean; members: number } | null>('group', { slug }).catch(() => null);
    setGroup(r?.group ?? null);
    setMember(!!r?.member);
    setCount(r?.members ?? 0);
  }, [slug, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async () => {
    if (!group || !profile) return;
    await call('joinGroup', { id: group.id, join: !member }).catch(() => {});
    await load();
  };

  if (group === undefined) return <Spinner />;
  if (!group) return <EmptyState title="Groupe introuvable" />;

  return (
    <div className="space-y-5">
      <Link href="/communaute" className="text-sm font-semibold text-plum-700">
        ← Communauté
      </Link>
      <div className="rounded-2xl bg-gradient-to-br from-plum-700 to-rose-500 p-6 text-white">
        <h1 className="text-2xl font-bold">{group.name}</h1>
        <p className="mt-1 text-white/90">{group.description}</p>
        <div className="mt-4 flex items-center gap-3">
          <Button variant={member ? 'secondary' : 'primary'} onClick={toggle} className={member ? '' : 'bg-surface !text-plum-800 hover:bg-plum-50'}>
            {member ? 'Quitter le groupe' : 'Rejoindre le groupe'}
          </Button>
          <span className="text-sm text-white/80">
            {count} membre{count > 1 ? 's' : ''}
          </span>
        </div>
      </div>
      <Feed groupId={group.id} groups={[group]} />
    </div>
  );
}
