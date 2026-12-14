import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { purgeRetention } from '@/server/retention';
import { ensureMigrated } from '@/server/db';

export const dynamic = 'force-dynamic';

/** Tâche quotidienne (tâche cron cPanel) : applique les durées de conservation RGPD. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = new URL(req.url).searchParams.get('secret') ?? req.headers.get('x-cron-secret') ?? '';
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 });
  }
  await ensureMigrated();
  return NextResponse.json(await purgeRetention());
}
