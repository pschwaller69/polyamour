import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { exec, q, tx } from './db';
import { removeUserFiles } from './files';

const NOBODY = '00000000-0000-0000-0000-000000000000';
/** Signalements graves encore ouverts : conservés le temps d'être traités (protection des mineurs, menaces). */
const URGENT = "(status = 'open' AND severity = 4)";

/** Vide les signalements visant des comptes supprimés, sauf les signalements graves encore ouverts. */
export async function scrubOrphanReports(): Promise<number> {
  const r = await exec(
    `UPDATE reports SET snapshot = '{}', details = '', target_id = ?, status = IF(status = 'open', 'dismissed', status),
       resolution = IF(status = 'dismissed' AND resolution IS NULL, 'Compte supprimé.', resolution)
     WHERE target_user_id IS NULL AND target_id <> ? AND NOT ${URGENT}`,
    [NOBODY, NOBODY],
  );
  return r.affectedRows;
}

/** Efface un compte : fichiers, données, et copies de ses contenus gardées dans les signalements. */
export async function eraseUser(userId: string): Promise<void> {
  await removeUserFiles(userId);
  await tx(async (c) => {
    // Signalements envoyés par la personne : ses propres messages sont retirés de la copie de conversation.
    const [sent] = await c.query<RowDataPacket[]>("SELECT id, snapshot FROM reports WHERE reporter_id = ? AND target_type = 'profile'", [userId]);
    for (const r of sent) {
      let snap: { conversation?: { from: string }[] };
      try {
        snap = JSON.parse(r.snapshot as string);
      } catch {
        continue;
      }
      if (!Array.isArray(snap.conversation)) continue;
      snap.conversation = snap.conversation.filter((m) => m.from !== 'signalant');
      await c.query('UPDATE reports SET snapshot = ? WHERE id = ?', [JSON.stringify(snap), r.id]);
    }
    await c.query('DELETE FROM users WHERE id = ?', [userId]);
  });
  await scrubOrphanReports();
}

/** Signalements traités depuis plus d'un an : supprimés, comme le journal de modération. */
export async function purgeOldReports(): Promise<number> {
  await q("UPDATE reports SET handled_at = UTC_TIMESTAMP(3) WHERE status <> 'open' AND handled_at IS NULL");
  return (await exec("DELETE FROM reports WHERE status <> 'open' AND handled_at < UTC_TIMESTAMP(3) - INTERVAL 1 YEAR")).affectedRows;
}
