'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Feed } from '@/components/Community';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Group } from '@/lib/types';

export default function GroupPage() {
  const { slug } = useParams<{ slug: string }>();
  const { profile } = useAuth();
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [member, setMember] = useState(false);
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    if (!profile) return;
    const sb = supabase();
    const { data: g } = await sb.from('groups').select('*').eq('slug', slug).maybeSingle();
    setGroup((g as Group) ?? null);
    if (!g) return;
    const [{ data: m }, { count: c }] = await Promise.all([
      sb.from('group_members').select('group_id').eq('group_id', g.id).eq('user_id', profile.id).maybeSingle(),
      sb.from('group_members').select('user_id', { count: 'exact', head: true }).eq('group_id', g.id),
    ]);
    setMember(!!m);
    setCount(c ?? 0);
  }, [slug, profile]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async () => {
    if (!group || !profile) return;
    const sb = supabase();
    if (member) await sb.from('group_members').delete().eq('group_id', group.id).eq('user_id', profile.id);
    else await sb.from('group_members').insert({ group_id: group.id, user_id: profile.id });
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
          <Button variant={member ? 'secondary' : 'primary'} onClick={toggle} className={member ? '' : 'bg-white !text-plum-800 hover:bg-plum-50'}>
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
