import 'server-only';
import { AGE_SQL, clean, cleanAll, countSince, fail, idOf, intOf, isAdmin, logModeration, notifyMember, oneOf, str } from '../core';
import { exec, one, q, tx } from '../db';
import { removeFile } from '../files';
import { sendMail, mails } from '../mail';
import type { ActionDef, Ctx } from './types';

const need = (v: unknown, msg: string, max = 2000) => {
  const s = str(v, max, 'message').trim();
  if (!s) fail(msg);
  return s;
};
const opt = (v: unknown) => str(v ?? '', 2000, 'message').trim() || null;

/** Avis au membre + e-mail discret l'invitant à se connecter. */
async function notice(userId: string, kind: string, message: string) {
  await notifyMember(userId, kind, message);
  const u = await one<{ email: string }>('SELECT email FROM users WHERE id = ?', [userId]);
  if (u) {
    const m = mails.notice();
    void sendMail(u.email, m.subject, m.text).catch(() => {});
  }
}

async function resolveReport(ctx: Ctx, report: unknown, resolution: string) {
  if (!report) return;
  await q("UPDATE reports SET status = 'resolved', resolution = ?, handled_by = ?, handled_at = UTC_TIMESTAMP(3) WHERE id = ?", [
    resolution,
    ctx.userId,
    idOf(report),
  ]);
  await informReporter(idOf(report), 'resolved');
}

/**
 * Informe l'auteur·rice d'un signalement de la décision (art. 16 §5 du DSA), sans détailler
 * la sanction éventuelle, qui ne regarde que la personne visée.
 */
async function informReporter(reportId: string, status: 'resolved' | 'dismissed') {
  const r = await one<{ reporter_id: string | null }>('SELECT reporter_id FROM reports WHERE id = ?', [reportId]);
  if (!r?.reporter_id) return;
  await notifyMember(
    r.reporter_id,
    'signalement',
    status === 'resolved'
      ? 'Ton signalement a été examiné par l’équipe de modération et des mesures ont été prises. Merci de veiller sur la communauté.'
      : 'Ton signalement a été examiné par l’équipe de modération : nous n’avons pas constaté de manquement à la charte. Merci de ta vigilance.',
  );
}

export const moderationActions: Record<string, ActionDef> = {
  modCounts: {
    level: 'team',
    run: async () => ({
      profiles: await countSince("SELECT COUNT(*) AS n FROM profiles WHERE status = 'pending'", []),
      flagged: await countSince("SELECT COUNT(*) AS n FROM profiles WHERE status = 'active' AND auto_flagged_at IS NOT NULL", []),
      photos: await countSince(
        "SELECT COUNT(*) AS n FROM photos ph JOIN profiles p ON p.id = ph.user_id WHERE ph.status = 'pending' AND p.status IN ('active', 'suspended')",
        [],
      ),
      verifications: await countSince("SELECT COUNT(*) AS n FROM verification_requests WHERE status = 'pending'", []),
      reports: await countSince("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'", []),
      appeals: await countSince("SELECT COUNT(*) AS n FROM member_notices WHERE appeal_status = 'pending'", []),
    }),
  },

  /** File des profils à valider (ou signalés automatiquement), avec leurs photos. */
  modProfiles: {
    level: 'team',
    run: async (_ctx, a) => {
      const rows = cleanAll<Record<string, unknown> & { id: string }>(
        a.flagged
          ? await q("SELECT * FROM profiles WHERE status = 'active' AND auto_flagged_at IS NOT NULL ORDER BY auto_flagged_at LIMIT 50")
          : await q("SELECT * FROM profiles WHERE status = 'pending' ORDER BY submitted_at LIMIT 50"),
      );
      const ids = rows.map((r) => r.id);
      const photos = ids.length ? await q(`SELECT * FROM photos WHERE user_id IN (${ids.map(() => '?').join(',')}) ORDER BY position, created_at`, ids) : [];
      return { profiles: rows, photos };
    },
  },

  modPhotos: {
    level: 'team',
    run: async () =>
      q(
        `SELECT ph.*, p.display_name, p.status AS profile_status FROM photos ph JOIN profiles p ON p.id = ph.user_id
         WHERE ph.status = 'pending' AND p.status IN ('active', 'suspended') ORDER BY ph.created_at LIMIT 60`,
      ),
  },

  modVerifications: {
    level: 'team',
    run: async () => {
      const list = await q<{ user_id: string }>(
        `SELECT v.id, v.user_id, v.gesture, v.path, v.submitted_at, p.display_name FROM verification_requests v JOIN profiles p ON p.id = v.user_id
         WHERE v.status = 'pending' ORDER BY v.submitted_at LIMIT 30`,
      );
      const ids = list.map((x) => x.user_id);
      const photos = ids.length
        ? await q(`SELECT id, user_id, path FROM photos WHERE status <> 'rejected' AND user_id IN (${ids.map(() => '?').join(',')}) ORDER BY position`, ids)
        : [];
      return { requests: list, photos };
    },
  },

  modReports: {
    level: 'team',
    run: async () =>
      cleanAll(
        await q(
          `SELECT r.*, t.display_name AS target_name, t.status AS target_status, rp.display_name AS reporter_name,
             (SELECT COUNT(*) FROM reports x WHERE x.target_user_id = r.target_user_id) AS target_reports
           FROM reports r LEFT JOIN profiles t ON t.id = r.target_user_id LEFT JOIN profiles rp ON rp.id = r.reporter_id
           WHERE r.status = 'open' ORDER BY r.severity DESC, r.created_at LIMIT 50`,
        ),
      ),
  },

  modAppeals: {
    level: 'team',
    run: async () =>
      q(
        `SELECT n.*, p.display_name FROM member_notices n JOIN profiles p ON p.id = n.user_id
         WHERE n.appeal_status = 'pending' ORDER BY n.appeal_at`,
      ),
  },

  modLog: {
    level: 'team',
    run: async () =>
      q(
        `SELECT l.*, m.display_name AS moderator_name, t.display_name AS target_name FROM moderation_log l
         LEFT JOIN profiles m ON m.id = l.moderator_id LEFT JOIN profiles t ON t.id = l.target_user_id
         ORDER BY l.created_at DESC LIMIT 100`,
      ),
  },

  modReviewProfile: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.user);
      const decision = oneOf(a.decision, ['approve', 'needs_info', 'refuse'] as const, 'décision');
      const msg = opt(a.message);
      if (id === ctx.userId) fail('Un autre membre de l’équipe doit valider ton propre profil.');
      const p = await one<{ status: string; role: string }>('SELECT status, role FROM profiles WHERE id = ?', [id]);
      if (!p) fail('Profil introuvable.');
      if (decision !== 'approve' && ['moderator', 'admin'].includes(p!.role) && !isAdmin(ctx.profile))
        fail('Seul·e un·e admin peut agir sur le profil d’un membre de l’équipe.', 403);
      if (decision === 'approve') {
        if (!['pending', 'needs_info', 'active'].includes(p!.status)) fail(`Ce profil ne peut pas être validé dans son état actuel (${p!.status}).`);
        await tx(async (c) => {
          await c.query(
            "UPDATE profiles SET status = 'active', activated_at = COALESCE(activated_at, UTC_TIMESTAMP(3)), review_flags = '[]', auto_flagged_at = NULL, moderator_message = NULL WHERE id = ?",
            [id],
          );
          await c.query("UPDATE photos SET status = 'approved', reviewed_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND status = 'pending'", [id]);
        });
        if (p!.status !== 'active') await notice(id, 'validation', msg ?? 'Bienvenue sur Polyamour ! Ton profil a été validé par l’équipe de modération.');
      } else if (decision === 'needs_info') {
        if (!msg) fail('Précise ce qu’il faut compléter.');
        await q("UPDATE profiles SET status = 'needs_info', moderator_message = ? WHERE id = ?", [msg, id]);
        await notice(id, 'complement', msg!);
      } else {
        if (!msg) fail('Un refus doit être motivé.');
        await q("UPDATE profiles SET status = 'refused', moderator_message = ? WHERE id = ?", [msg, id]);
        await notice(id, 'refus', msg!);
      }
      await logModeration(ctx.userId, `profil_${decision}`, id, 'profile', id, msg);
      return { ok: true };
    },
  },

  modReviewPhoto: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const approve = a.approve === true;
      const reason = opt(a.reason);
      const ph = await one<{ user_id: string; path: string }>('SELECT user_id, path FROM photos WHERE id = ?', [id]);
      if (!ph) fail('Photo introuvable.');
      await q('UPDATE photos SET status = ?, rejection_reason = ?, reviewed_at = UTC_TIMESTAMP(3) WHERE id = ?', [
        approve ? 'approved' : 'rejected',
        approve ? null : reason,
        id,
      ]);
      if (!approve) {
        await removeFile('photos', ph!.path);
        await notice(ph!.user_id, 'photo_refusee', reason ?? 'Une de tes photos ne respecte pas la charte (photos habillées, visage visible, pas de contenu explicite).');
      }
      await logModeration(ctx.userId, approve ? 'photo_validee' : 'photo_refusee', ph!.user_id, 'photo', id, reason);
      return { ok: true };
    },
  },

  modReviewVerification: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const approve = a.approve === true;
      const msg = opt(a.message);
      const r = await one<{ user_id: string; path: string | null }>("SELECT user_id, path FROM verification_requests WHERE id = ? AND status = 'pending'", [id]);
      if (!r) fail('Demande introuvable ou déjà traitée.');
      await q('UPDATE verification_requests SET status = ?, decided_at = UTC_TIMESTAMP(3), decided_by = ?, path = NULL WHERE id = ?', [
        approve ? 'approved' : 'rejected',
        ctx.userId,
        id,
      ]);
      await removeFile('verifications', r!.path);
      if (approve) await q('UPDATE profiles SET verified = 1 WHERE id = ?', [r!.user_id]);
      await notice(
        r!.user_id,
        'verification',
        approve
          ? 'Ton profil est vérifié : le badge apparaît désormais sur ton profil. Ton selfie a été supprimé.'
          : `${msg ?? 'Ta vérification n’a pas pu être validée. Tu peux recommencer depuis ton profil.'} Ton selfie a été supprimé.`,
      );
      await logModeration(ctx.userId, approve ? 'verification_validee' : 'verification_refusee', r!.user_id, 'verification', id, msg);
      return { ok: true };
    },
  },

  modSanction: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.user);
      const kind = oneOf(a.kind, ['avertissement', 'suspension', 'bannissement'] as const, 'sanction');
      const msg = need(a.message, 'Une sanction doit être motivée.');
      const days = intOf(a.days, 1, 365, 7);
      const t = await one<{ role: string }>('SELECT role FROM profiles WHERE id = ?', [id]);
      if (!t) fail('Membre introuvable.');
      if (id === ctx.userId) fail('Impossible de se sanctionner soi-même.');
      if (['moderator', 'admin'].includes(t!.role) && !isAdmin(ctx.profile)) fail('Seul·e un·e admin peut sanctionner un membre de l’équipe.');
      if (kind === 'suspension') {
        await q("UPDATE profiles SET status = 'suspended', suspended_until = UTC_TIMESTAMP(3) + INTERVAL ? DAY WHERE id = ?", [days, id]);
      } else if (kind === 'bannissement') {
        await q("UPDATE profiles SET status = 'banned', hidden = 1, suspended_until = NULL WHERE id = ?", [id]);
        await q('DELETE FROM push_subscriptions WHERE user_id = ?', [id]);
        await q('DELETE FROM sessions WHERE user_id = ?', [id]);
      }
      await notice(id, kind, msg + (kind === 'suspension' ? ` (suspension de ${days} jours)` : ''));
      await logModeration(ctx.userId, `sanction_${kind}`, id, 'profile', id, msg);
      await resolveReport(ctx, a.report, `${kind} : ${msg}`);
      return { ok: true };
    },
  },

  modLiftSanction: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.user);
      const msg = opt(a.message);
      const r = await exec(
        "UPDATE profiles SET status = 'active', suspended_until = NULL, hidden = 0, activated_at = COALESCE(activated_at, UTC_TIMESTAMP(3)) WHERE id = ? AND status IN ('suspended', 'banned', 'refused')",
        [id],
      );
      if (!r.affectedRows) fail('Aucune sanction à lever.');
      await notice(id, 'recours', msg ?? 'La mesure qui te concernait a été levée. Bon retour sur Polyamour.');
      await logModeration(ctx.userId, 'sanction_levee', id, 'profile', id, msg);
      return { ok: true };
    },
  },

  modRemoveContent: {
    level: 'team',
    run: async (ctx, a) => {
      const type = oneOf(a.type, ['post', 'comment', 'message', 'photo'] as const, 'type');
      const id = idOf(a.id);
      const msg = need(a.message, 'Le retrait doit être motivé.');
      let user: string | null = null;
      if (type === 'post') {
        const p = await one<{ author_id: string; image_path: string | null }>('SELECT author_id, image_path FROM posts WHERE id = ?', [id]);
        if (p) {
          user = p.author_id;
          await q('UPDATE posts SET removed = 1, removed_reason = ?, image_path = NULL WHERE id = ?', [msg, id]);
          await removeFile('community', p.image_path);
        }
      } else if (type === 'comment') {
        const c = await one<{ author_id: string }>('SELECT author_id FROM comments WHERE id = ?', [id]);
        if (c) {
          user = c.author_id;
          await q('UPDATE comments SET removed = 1, removed_reason = ? WHERE id = ?', [msg, id]);
        }
      } else if (type === 'message') {
        const m = await one<{ sender_id: string }>('SELECT sender_id FROM messages WHERE id = ?', [id]);
        if (m) {
          user = m.sender_id;
          await q('DELETE FROM messages WHERE id = ?', [id]);
        }
      } else {
        const ph = await one<{ user_id: string; path: string }>('SELECT user_id, path FROM photos WHERE id = ?', [id]);
        if (ph) {
          user = ph.user_id;
          await q("UPDATE photos SET status = 'rejected', rejection_reason = ?, reviewed_at = UTC_TIMESTAMP(3) WHERE id = ?", [msg, id]);
          await removeFile('photos', ph.path);
        }
      }
      if (!user) fail('Contenu introuvable.');
      await notice(user!, 'contenu_retire', msg);
      await logModeration(ctx.userId, 'contenu_retire', user, type, id, msg);
      await resolveReport(ctx, a.report, `contenu retiré : ${msg}`);
      return { ok: true };
    },
  },

  modRestoreContent: {
    level: 'team',
    run: async (ctx, a) => {
      const type = oneOf(a.type, ['post', 'comment'] as const, 'type');
      const id = idOf(a.id);
      await q(`UPDATE ${type === 'post' ? 'posts' : 'comments'} SET auto_hidden = 0, removed = 0, removed_reason = NULL WHERE id = ?`, [id]);
      await logModeration(ctx.userId, 'contenu_restaure', null, type, id, null);
      return { ok: true };
    },
  },

  modResolveReport: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const status = oneOf(a.status, ['resolved', 'dismissed'] as const, 'statut');
      const resolution = opt(a.resolution);
      const r = await one<{ target_type: string; target_id: string; target_user_id: string | null }>(
        'SELECT target_type, target_id, target_user_id FROM reports WHERE id = ?',
        [id],
      );
      if (!r) fail('Signalement introuvable.');
      await q('UPDATE reports SET status = ?, resolution = ?, handled_by = ?, handled_at = UTC_TIMESTAMP(3) WHERE id = ?', [status, resolution, ctx.userId, id]);
      if (status === 'dismissed' && (r!.target_type === 'post' || r!.target_type === 'comment')) {
        const open = await one("SELECT 1 AS x FROM reports WHERE target_type = ? AND target_id = ? AND status = 'open' LIMIT 1", [r!.target_type, r!.target_id]);
        if (!open) await q(`UPDATE ${r!.target_type === 'post' ? 'posts' : 'comments'} SET auto_hidden = 0 WHERE id = ?`, [r!.target_id]);
      }
      await informReporter(id, status);
      await logModeration(ctx.userId, `signalement_${status}`, r!.target_user_id, 'report', id, resolution);
      return { ok: true };
    },
  },

  modAddNote: {
    level: 'team',
    run: async (ctx, a) => {
      const note = need(a.note, 'Note vide.', 5000);
      await q('INSERT INTO moderator_notes (id, user_id, author_id, note) VALUES (UUID(), ?, ?, ?)', [idOf(a.user), ctx.userId, note]);
      return { ok: true };
    },
  },

  modAnswerAppeal: {
    level: 'team',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const accept = a.accept === true;
      const answer = need(a.answer, 'La réponse au recours doit être motivée.');
      const n = await one<{ user_id: string; kind: string }>("SELECT user_id, kind FROM member_notices WHERE id = ? AND appeal_status = 'pending'", [id]);
      if (!n) fail('Recours introuvable ou déjà traité.');
      await q('UPDATE member_notices SET appeal_status = ?, appeal_answer = ? WHERE id = ?', [accept ? 'accepted' : 'rejected', answer, id]);
      if (accept && ['suspension', 'bannissement', 'refus'].includes(n!.kind)) {
        await q(
          "UPDATE profiles SET status = 'active', suspended_until = NULL, hidden = 0, activated_at = COALESCE(activated_at, UTC_TIMESTAMP(3)) WHERE id = ?",
          [n!.user_id],
        );
      }
      await notice(
        n!.user_id,
        'recours',
        (accept ? 'Ton recours a été accepté. ' : 'Ton recours a été examiné et la décision est maintenue. ') + answer,
      );
      await logModeration(ctx.userId, accept ? 'recours_accepte' : 'recours_rejete', n!.user_id, 'notice', id, answer);
      return { ok: true };
    },
  },

  modMemberFile: {
    level: 'team',
    run: async (_ctx, a) => {
      const id = idOf(a.user);
      const p = await one<Record<string, unknown>>(`SELECT p.*, ${AGE_SQL('p.birthdate')} AS age FROM profiles p WHERE p.id = ?`, [id]);
      if (!p) return null;
      const { lat: _lat, lng: _lng, ...profile } = clean<Record<string, unknown>>(p);
      const email = await one<{ email: string }>('SELECT email FROM users WHERE id = ?', [id]);
      return {
        profile: { ...profile, email: email?.email ?? null },
        photos: await q('SELECT * FROM photos WHERE user_id = ? ORDER BY position, created_at', [id]),
        reports_received: cleanAll(await q('SELECT * FROM reports WHERE target_user_id = ? ORDER BY created_at DESC', [id])),
        reports_made: await countSince('SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ?', [id]),
        notices: await q('SELECT * FROM member_notices WHERE user_id = ? ORDER BY created_at DESC', [id]),
        notes: await q(
          'SELECT x.note, x.created_at AS at, a.display_name AS author FROM moderator_notes x LEFT JOIN profiles a ON a.id = x.author_id WHERE x.user_id = ? ORDER BY x.created_at DESC',
          [id],
        ),
        log: await q(
          'SELECT l.action, l.note, l.created_at AS at, a.display_name AS `by` FROM moderation_log l LEFT JOIN profiles a ON a.id = l.moderator_id WHERE l.target_user_id = ? ORDER BY l.created_at DESC',
          [id],
        ),
        stats: {
          likes_24h: await countSince('SELECT COUNT(*) AS n FROM likes WHERE liker_id = ? AND created_at > UTC_TIMESTAMP(3) - INTERVAL 24 HOUR', [id]),
          matches: await countSince('SELECT COUNT(*) AS n FROM matches WHERE user_a = ? OR user_b = ?', [id, id]),
          posts: await countSince('SELECT COUNT(*) AS n FROM posts WHERE author_id = ?', [id]),
          blocked_by: await countSince('SELECT COUNT(*) AS n FROM blocks WHERE blocked_id = ?', [id]),
        },
      };
    },
  },

  modSearch: {
    level: 'team',
    run: async (_ctx, a) => {
      const query = str(a.query ?? '', 80, 'recherche').trim();
      const status = a.status ? str(a.status, 16, 'statut') : null;
      const params: unknown[] = [];
      let where = '1 = 1';
      if (query) {
        where += ' AND (p.display_name LIKE ? OR p.city LIKE ? OR u.email = ?)';
        const like = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
        params.push(like, like, query.toLowerCase());
      }
      if (status) {
        where += ' AND p.status = ?';
        params.push(status);
      }
      return cleanAll(
        await q(
          `SELECT p.id, p.display_name, ${AGE_SQL('p.birthdate')} AS age, p.city, p.status, p.role, p.verified, p.created_at, p.last_seen_at,
             (SELECT COUNT(*) FROM reports r WHERE r.target_user_id = p.id) AS reports
           FROM profiles p JOIN users u ON u.id = p.id WHERE ${where} ORDER BY p.created_at DESC LIMIT 100`,
          params,
        ),
      );
    },
  },

  adminSetRole: {
    level: 'admin',
    run: async (ctx, a) => {
      const id = idOf(a.user);
      const role = oneOf(a.role, ['member', 'moderator', 'admin'] as const, 'rôle');
      if (id === ctx.userId && role !== 'admin') fail('Demande à un·e autre admin de retirer ton rôle.');
      await q('UPDATE profiles SET role = ? WHERE id = ?', [role, id]);
      await logModeration(ctx.userId, `role_${role}`, id, 'profile', id, null);
      return { ok: true };
    },
  },
};
