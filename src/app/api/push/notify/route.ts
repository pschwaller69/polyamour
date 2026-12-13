import { NextResponse } from 'next/server';
import { sendNotification, setVapidDetails } from 'web-push';
import { adminClient } from '@/lib/server/admin';

/**
 * Appelé par un « Database Webhook » Supabase à chaque nouveau message ou match.
 * Les notifications sont volontairement sans contenu (discrétion).
 */
export async function POST(req: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  if (!secret || req.headers.get('x-webhook-secret') !== secret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const sb = adminClient();
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!sb || !pub || !priv) return NextResponse.json({ skipped: true });
  setVapidDetails(process.env.VAPID_SUBJECT ?? 'mailto:contact@example.org', pub, priv);

  const payload = (await req.json().catch(() => null)) as { type?: string; table?: string; record?: Record<string, string> } | null;
  if (!payload || payload.type !== 'INSERT' || !payload.record) return NextResponse.json({ ignored: true });

  let recipients: string[] = [];
  let message: { title: string; body: string; url: string; tag: string };

  if (payload.table === 'messages') {
    const { data: m } = await sb.from('matches').select('user_a, user_b').eq('id', payload.record.match_id).maybeSingle();
    if (!m) return NextResponse.json({ ignored: true });
    recipients = [m.user_a === payload.record.sender_id ? m.user_b : m.user_a];
    message = { title: 'Polyamour', body: 'Tu as reçu un nouveau message.', url: `/messages/${payload.record.match_id}`, tag: `msg-${payload.record.match_id}` };
  } else if (payload.table === 'matches') {
    recipients = [payload.record.user_a, payload.record.user_b];
    message = { title: 'Polyamour', body: 'Tu as un nouveau match !', url: `/messages/${payload.record.id}`, tag: 'match' };
  } else {
    return NextResponse.json({ ignored: true });
  }

  const { data: subs } = await sb.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', recipients);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), { TTL: 3600 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sb.from('push_subscriptions').delete().eq('id', s.id);
      }
    }),
  );
  return NextResponse.json({ sent });
}
