import { isActiveProfile, isTeam } from '@/server/core';
import { loadContext } from '@/server/actions';
import { ensureMigrated, one } from '@/server/db';
import { BUCKETS, readStored, type Bucket } from '@/server/files';

export const dynamic = 'force-dynamic';

const deny = () => new Response('Introuvable', { status: 404 });

/** Images privées : servies uniquement aux personnes qui ont le droit de les voir. */
export async function GET(_req: Request, { params }: { params: Promise<{ bucket: string; path: string[] }> }) {
  const { bucket, path: parts } = await params;
  if (!BUCKETS.includes(bucket as Bucket) || parts.length !== 2) return deny();
  const path = parts.join('/');
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/.test(path)) return deny();
  await ensureMigrated();
  const ctx = await loadContext();
  if (!ctx) return deny();
  const owner = path.slice(0, 36);
  const me = ctx.userId;
  const team = isTeam(ctx.profile);
  let ok = owner === me || team;

  if (!ok && bucket === 'photos' && isActiveProfile(ctx.profile)) {
    ok = !!(await one(
      `SELECT 1 AS x FROM photos ph JOIN profiles p ON p.id = ph.user_id
       WHERE ph.path = ? AND ph.status = 'approved' AND p.status = 'active'
         AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_id = p.id) OR (b.blocked_id = ? AND b.blocker_id = p.id))`,
      [path, me, me],
    ));
  }
  if (!ok && bucket === 'community' && isActiveProfile(ctx.profile)) {
    ok = !!(await one(
      `SELECT 1 AS x FROM posts po WHERE po.image_path = ? AND po.removed = 0 AND po.auto_hidden = 0
         AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_id = po.author_id) OR (b.blocked_id = ? AND b.blocker_id = po.author_id))`,
      [path, me, me],
    ));
  }
  if (!ok) return deny();
  const data = await readStored(bucket as Bucket, path);
  if (!data) return deny();
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    },
  });
}
