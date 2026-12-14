import 'server-only';
import { exec, q } from './db';
import { removeFile, removeUserFiles } from './files';
import { mails, sendMail, siteUrl } from './mail';

/**
 * Durées de conservation (voir politique de confidentialité) :
 * - comptes inactifs depuis 2 ans : supprimés (e-mail d'avertissement 30 jours avant) ;
 * - inscriptions jamais finalisées depuis 90 jours : supprimées ;
 * - journal de modération et signalements traités : 1 an ; demandes de vérification closes : 30 jours ;
 * - sessions, jetons et compteurs anti-abus expirés.
 */
export async function purgeRetention() {
  const out: Record<string, number> = {};

  const warn = await q<{ id: string; email: string }>(
    `SELECT u.id, u.email FROM users u JOIN profiles p ON p.id = u.id
     WHERE p.role = 'member' AND p.last_seen_at < UTC_TIMESTAMP(3) - INTERVAL 23 MONTH
       AND p.last_seen_at >= UTC_TIMESTAMP(3) - INTERVAL 23 MONTH - INTERVAL 1 DAY`,
  );
  for (const u of warn) {
    await sendMail(
      u.email,
      'Ton compte Polyamour sera bientôt supprimé',
      `Tu ne t’es pas connecté·e à Polyamour depuis presque 2 ans. Sans connexion de ta part, ton compte et toutes tes données seront supprimés dans 30 jours.\n\nPour le garder, connecte-toi simplement : ${siteUrl()}/connexion`,
    ).catch(() => {});
  }
  out.avertis = warn.length;

  const old = await q<{ id: string }>(
    `SELECT u.id FROM users u LEFT JOIN profiles p ON p.id = u.id
     WHERE (p.id IS NOT NULL AND p.role = 'member' AND p.last_seen_at < UTC_TIMESTAMP(3) - INTERVAL 2 YEAR)
        OR (p.id IS NOT NULL AND p.status = 'draft' AND p.updated_at < UTC_TIMESTAMP(3) - INTERVAL 90 DAY)
        OR (p.id IS NULL AND u.created_at < UTC_TIMESTAMP(3) - INTERVAL 90 DAY)`,
  );
  for (const u of old) {
    await removeUserFiles(u.id);
    await exec('DELETE FROM users WHERE id = ?', [u.id]);
  }
  out.comptes_supprimes = old.length;

  const verifs = await q<{ path: string | null }>(
    "SELECT path FROM verification_requests WHERE status IN ('approved', 'rejected') AND decided_at < UTC_TIMESTAMP(3) - INTERVAL 30 DAY",
  );
  for (const v of verifs) await removeFile('verifications', v.path);
  out.verifications = (await exec("DELETE FROM verification_requests WHERE status IN ('approved', 'rejected') AND decided_at < UTC_TIMESTAMP(3) - INTERVAL 30 DAY")).affectedRows;
  out.journal = (await exec('DELETE FROM moderation_log WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL 1 YEAR')).affectedRows;
  out.signalements = (await exec("DELETE FROM reports WHERE status <> 'open' AND handled_at < UTC_TIMESTAMP(3) - INTERVAL 1 YEAR")).affectedRows;
  await exec('DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP(3)');
  await exec('DELETE FROM auth_tokens WHERE expires_at < UTC_TIMESTAMP(3) - INTERVAL 1 DAY');
  await exec('DELETE FROM rate_events WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL 1 DAY');
  await exec('DELETE FROM passes WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL 30 DAY');
  return out;
}
