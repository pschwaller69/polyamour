import 'server-only';
import { sendNotification, setVapidDetails } from 'web-push';
import { q } from './db';

let configured = false;

/** Notification discrète (sans nom ni contenu) envoyée à des membres. Ne bloque jamais l'action en cours. */
export function pushTo(userIds: string[], message: { body: string; url: string; tag: string }) {
  const pub = process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || !userIds.length) return;
  if (!configured) {
    setVapidDetails(process.env.VAPID_SUBJECT ?? 'mailto:contact@example.org', pub, priv);
    configured = true;
  }
  void (async () => {
    const subs = await q<{ id: string; endpoint: string; p256dh: string; auth: string }>(
      `SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id IN (${userIds.map(() => '?').join(',')})`,
      userIds,
    );
    await Promise.all(
      subs.map(async (s) => {
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: 'Polyamour', ...message }), { TTL: 3600 });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await q('DELETE FROM push_subscriptions WHERE id = ?', [s.id]);
        }
      }),
    );
  })().catch(() => {});
}
