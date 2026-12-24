import 'server-only';
import {
  ACTIVE_SQL, AGE_SQL, AVATAR_SQL, cleanAll, clean, countSince, fail, fuzzyKm, GENDERS, idOf, intOf, isActiveId, isBlockedBetween,
  kmBetween, listOf, LOOKING_FOR, NOT_BLOCKED_SQL, oneOf, PARTNER_LABELS, str,
} from '../core';
import { exec, one, q, tx, uuid } from '../db';
import { pushTo } from '../push';
import type { ActionDef, Ctx } from './types';

const inTrial = (ctx: Ctx) => !ctx.profile!.activated_at || new Date(ctx.profile!.activated_at).getTime() > Date.now() - 14 * 86400_000;
const pair = (a: string, b: string) => (a < b ? [a, b] : [b, a]);

const CARD_COLS = (alias: string) => `${alias}.id, ${alias}.display_name, ${AGE_SQL(`${alias}.birthdate`)} AS age, ${alias}.gender, ${alias}.orientation,
  ${alias}.pronouns, ${alias}.bio, ${alias}.boundaries, ${alias}.city, ${alias}.country, ${alias}.looking_for, ${alias}.relationship_status,
  ${alias}.partners_count, ${alias}.relationship_style, ${alias}.experience, ${alias}.verified, ${alias}.match_enabled,
  (${alias}.role IN ('moderator', 'admin')) AS is_team, ${alias}.activated_at, ${AVATAR_SQL(`${alias}.id`)} AS photo_path`;

async function participant(matchId: string, me: string) {
  const m = await one<{ id: string; user_a: string; user_b: string }>('SELECT id, user_a, user_b FROM matches WHERE id = ? AND (user_a = ? OR user_b = ?)', [
    matchId,
    me,
    me,
  ]);
  if (!m) fail('Conversation introuvable.', 404);
  return { ...m!, other: m!.user_a === me ? m!.user_b : m!.user_a };
}

export const socialActions: Record<string, ActionDef> = {
  discover: {
    level: 'active',
    run: async (ctx, a) => {
      const me = ctx.profile!;
      if (!me.match_enabled) fail('Active la partie rencontres dans ton profil pour découvrir des membres.', 403);
      // 0 = sans limite de distance (personnes très mobiles).
      const rawKm = a.max_km === 0 || a.max_km === '0' ? 0 : intOf(a.max_km, 5, 200, me.pref_distance_km || 0);
      const km = rawKm === 0 ? 0 : Math.min(200, Math.max(5, rawKm));
      const minAge = intOf(a.min_age, 18, 99, me.pref_min_age);
      const maxAge = intOf(a.max_age, 18, 99, me.pref_max_age);
      const looking = a.looking_for ? listOf(a.looking_for, LOOKING_FOR, 'intentions') : [];
      const situation = a.situation ? oneOf(a.situation, ['solo', 'en_relation'] as const, 'situation') : null;
      const genders = a.genders ? listOf(a.genders, GENDERS, 'genres') : [];
      const limit = intOf(a.limit, 1, 50, 30);
      // Pré-filtre rectangulaire (index), puis distance exacte en JS.
      const params: unknown[] = [me.id, minAge, maxAge];
      let extra = '';
      if (km) {
        const dLat = km / 111;
        const dLng = km / (111 * Math.max(0.1, Math.cos((me.lat * Math.PI) / 180)));
        extra += ' AND p.lat BETWEEN ? AND ? AND p.lng BETWEEN ? AND ?';
        params.push(me.lat - dLat, me.lat + dLat, me.lng - dLng, me.lng + dLng);
      }
      if (situation) {
        extra += ' AND p.relationship_status = ?';
        params.push(situation);
      }
      if (genders.length) {
        extra += ` AND p.gender IN (${genders.map(() => '?').join(',')})`;
        params.push(...genders);
      }
      params.push(me.id, me.id, me.id, me.id, me.id, me.id, me.id);
      const rows = await q<Record<string, unknown> & { lat: number; lng: number; looking_for: string }>(
        `SELECT p.id, p.display_name, ${AGE_SQL('p.birthdate')} AS age, p.gender, p.orientation, p.pronouns, p.city, p.lat, p.lng, p.bio,
           p.looking_for, p.relationship_status, p.relationship_style, p.experience, p.verified, p.last_seen_at, ${AVATAR_SQL('p.id')} AS photo_path
         FROM profiles p
         WHERE p.id <> ? AND p.status = 'active' AND p.match_enabled = 1 AND p.hidden = 0
           AND ${AGE_SQL('p.birthdate')} BETWEEN ? AND ? ${extra}
           AND EXISTS (SELECT 1 FROM photos ph WHERE ph.user_id = p.id AND ph.status = 'approved')
           AND ${NOT_BLOCKED_SQL('p.id')}
           AND NOT EXISTS (SELECT 1 FROM likes l WHERE l.liker_id = ? AND l.liked_id = p.id)
           AND NOT EXISTS (SELECT 1 FROM passes s WHERE s.passer_id = ? AND s.passed_id = p.id AND s.created_at > UTC_TIMESTAMP(3) - INTERVAL 30 DAY)
           AND NOT EXISTS (SELECT 1 FROM matches m WHERE (m.user_a = ? AND m.user_b = p.id) OR (m.user_b = ? AND m.user_a = p.id))
         ORDER BY ABS(p.lat - ?) + ABS(p.lng - ?)
         LIMIT 2000`,
        [...params, me.lat, me.lng],
      );
      return cleanAll<Record<string, unknown> & { lat: number; lng: number; looking_for: string[]; last_seen_at: Date }>(rows)
        .filter((r) => !looking.length || r.looking_for.some((x) => looking.includes(x)))
        .map((r) => ({ r, km: kmBetween(me.lat, me.lng, r.lat, r.lng) }))
        .filter((x) => !km || x.km <= km)
        .sort((x, y) => x.km - y.km || new Date(y.r.last_seen_at).getTime() - new Date(x.r.last_seen_at).getTime())
        .slice(0, limit)
        .map(({ r, km: d }) => {
          const { lat: _lat, lng: _lng, last_seen_at: _ls, ...rest } = r;
          return { ...rest, distance_km: fuzzyKm(d) };
        });
    },
  },

  /** Fiche d'un membre : carte publique, photos validées, distance, état du like/match, partenaires. */
  member: {
    level: 'active',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const me = ctx.userId;
      const card = await one(
        `SELECT ${CARD_COLS('p')}, p.lat, p.lng FROM profiles p WHERE p.id = ? AND p.status = 'active' AND ${NOT_BLOCKED_SQL('p.id')}`,
        [id, me, me],
      );
      if (!card) return null;
      const c = clean<Record<string, unknown> & { lat: number; lng: number }>(card);
      const { lat, lng, ...pub } = c;
      const [ua, ub] = pair(me, id);
      const [photos, iLiked, theyLiked, match, partners] = await Promise.all([
        q("SELECT id, path, position FROM photos WHERE user_id = ? AND status = 'approved' ORDER BY position, created_at", [id]),
        one('SELECT 1 AS x FROM likes WHERE liker_id = ? AND liked_id = ?', [me, id]),
        one('SELECT 1 AS x FROM likes WHERE liker_id = ? AND liked_id = ?', [id, me]),
        one<{ id: string }>('SELECT id FROM matches WHERE user_a = ? AND user_b = ?', [ua, ub]),
        q(
          `SELECT o.id AS partner_id, o.display_name, l.label FROM partner_links l
           JOIN profiles o ON o.id = IF(l.requester_id = ?, l.partner_id, l.requester_id)
           WHERE (l.requester_id = ? OR l.partner_id = ?) AND l.status = 'accepted' AND o.status = 'active' AND ${NOT_BLOCKED_SQL('o.id')}`,
          [id, id, id, me, me],
        ),
      ]);
      const link = await one<{ id: string }>('SELECT id FROM partner_links WHERE pair_key = ?', [`${ua}:${ub}`]);
      return {
        card: pub,
        photos,
        distance_km: id === me ? null : fuzzyKm(kmBetween(ctx.profile!.lat, ctx.profile!.lng, lat, lng)),
        liked: !!iLiked,
        liked_me: !!theyLiked && !!match,
        match_id: match?.id ?? null,
        partners,
        has_link: !!link,
      };
    },
  },

  like: {
    level: 'active',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const me = ctx.profile!;
      if (id === me.id) fail('Action impossible.');
      if (!me.match_enabled) fail('Active la partie rencontres pour liker des profils.', 403);
      const target = await one<{ status: string; match_enabled: number }>('SELECT status, match_enabled FROM profiles WHERE id = ?', [id]);
      if (!target || target.status !== 'active' || !target.match_enabled || (await isBlockedBetween(me.id, id))) fail('Ce profil n’est plus disponible.');
      const limit = inTrial(ctx) ? 20 : 100;
      if ((await countSince('SELECT COUNT(*) AS n FROM likes WHERE liker_id = ? AND created_at > UTC_TIMESTAMP(3) - INTERVAL 24 HOUR', [me.id])) >= limit)
        fail(`Limite de ${limit} likes par 24 h atteinte. Reviens demain !`);
      const [ua, ub] = pair(me.id, id);
      const res = await tx(async (c) => {
        await c.query('INSERT IGNORE INTO likes (liker_id, liked_id) VALUES (?, ?)', [me.id, id]);
        const [back] = await c.query<import('mysql2').RowDataPacket[]>('SELECT 1 FROM likes WHERE liker_id = ? AND liked_id = ?', [id, me.id]);
        if (!back.length) return { matched: false, match_id: null as string | null, fresh: false };
        const mid = uuid();
        const [ins] = await c.query<import('mysql2').ResultSetHeader>('INSERT IGNORE INTO matches (id, user_a, user_b) VALUES (?, ?, ?)', [mid, ua, ub]);
        const [m] = await c.query<import('mysql2').RowDataPacket[]>('SELECT id FROM matches WHERE user_a = ? AND user_b = ?', [ua, ub]);
        return { matched: true, match_id: m[0].id as string, fresh: ins.affectedRows > 0 };
      });
      if (res.fresh) pushTo([id], { body: 'Tu as un nouveau match 💜', url: '/messages', tag: 'match' });
      return { matched: res.matched, match_id: res.match_id };
    },
  },

  unlike: {
    level: 'active',
    run: async (ctx, a) => {
      await q('DELETE FROM likes WHERE liker_id = ? AND liked_id = ?', [ctx.userId, idOf(a.id)]);
      return { ok: true };
    },
  },

  pass: {
    level: 'active',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      await q('INSERT INTO passes (passer_id, passed_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE created_at = UTC_TIMESTAMP(3)', [ctx.userId, id]);
      return { ok: true };
    },
  },

  matches: {
    level: 'active',
    run: async (ctx) => {
      const me = ctx.userId;
      const rows = await q(
        `SELECT m.id AS match_id, o.id AS other_id, o.display_name, ${AVATAR_SQL('o.id')} AS photo_path, o.verified, m.created_at,
           (SELECT x.body FROM messages x WHERE x.match_id = m.id ORDER BY x.created_at DESC LIMIT 1) AS last_message,
           (SELECT x.created_at FROM messages x WHERE x.match_id = m.id ORDER BY x.created_at DESC LIMIT 1) AS last_message_at,
           (SELECT x.sender_id FROM messages x WHERE x.match_id = m.id ORDER BY x.created_at DESC LIMIT 1) AS last_sender_id,
           (SELECT COUNT(*) FROM messages x WHERE x.match_id = m.id AND x.sender_id <> ? AND x.read_at IS NULL) AS unread
         FROM matches m JOIN profiles o ON o.id = IF(m.user_a = ?, m.user_b, m.user_a)
         WHERE (m.user_a = ? OR m.user_b = ?) AND o.status = 'active'
         ORDER BY COALESCE(m.last_message_at, m.created_at) DESC`,
        [me, me, me, me],
      );
      return cleanAll(rows);
    },
  },

  /** Compteurs pour les pastilles : messages non lus et avis non lus. */
  badges: {
    level: 'user',
    run: async (ctx) => {
      const me = ctx.userId;
      const [u, n] = await Promise.all([
        countSince(
          `SELECT COUNT(*) AS n FROM messages x JOIN matches m ON m.id = x.match_id
           WHERE (m.user_a = ? OR m.user_b = ?) AND x.sender_id <> ? AND x.read_at IS NULL`,
          [me, me, me],
        ),
        countSince('SELECT COUNT(*) AS n FROM member_notices WHERE user_id = ? AND read_at IS NULL', [me]),
      ]);
      return { unread: u, notices: n };
    },
  },

  /** Conversation : l'autre personne et les messages (depuis `after` pour l'actualisation). */
  conversation: {
    level: 'active',
    run: async (ctx, a) => {
      const m = await participant(idOf(a.id), ctx.userId);
      const other = await one(`SELECT o.id, o.display_name, o.verified, o.status, ${AVATAR_SQL('o.id')} AS photo_path FROM profiles o WHERE o.id = ?`, [m.other]);
      const after = typeof a.after === 'string' && !Number.isNaN(Date.parse(a.after)) ? new Date(a.after) : null;
      const messages = after
        ? await q('SELECT * FROM messages WHERE match_id = ? AND created_at > ? ORDER BY created_at', [m.id, after])
        : await q('SELECT * FROM (SELECT * FROM messages WHERE match_id = ? ORDER BY created_at DESC LIMIT 200) x ORDER BY created_at', [m.id]);
      // Accusés de lecture des messages envoyés (pour mettre à jour « Lu »)
      const lastRead = await one<{ t: Date | null }>('SELECT MAX(read_at) AS t FROM messages WHERE match_id = ? AND sender_id = ?', [m.id, ctx.userId]);
      const readUpTo = await one<{ t: Date | null }>(
        'SELECT MAX(created_at) AS t FROM messages WHERE match_id = ? AND sender_id = ? AND read_at IS NOT NULL',
        [m.id, ctx.userId],
      );
      const o = other ? clean<{ status: string }>(other) : null;
      return { match_id: m.id, other: o && o.status === 'active' ? o : null, messages, last_read_at: lastRead?.t ?? null, read_up_to: readUpTo?.t ?? null };
    },
  },

  sendMessage: {
    level: 'active',
    run: async (ctx, a) => {
      const m = await participant(idOf(a.id), ctx.userId);
      const body = str(a.body, 2000, 'message').trim();
      if (!body) fail('Message vide.');
      if (!(await isActiveId(m.other)) || (await isBlockedBetween(ctx.userId, m.other))) fail('Cette conversation n’est plus disponible.');
      const first = !(await one('SELECT 1 AS x FROM messages WHERE match_id = ? AND sender_id = ? LIMIT 1', [m.id, ctx.userId]));
      if (first && inTrial(ctx)) {
        const n = await countSince(
          `SELECT COUNT(DISTINCT x.match_id) AS n FROM messages x WHERE x.sender_id = ? AND x.created_at > UTC_TIMESTAMP(3) - INTERVAL 24 HOUR
             AND NOT EXISTS (SELECT 1 FROM messages y WHERE y.match_id = x.match_id AND y.sender_id = x.sender_id AND y.created_at < x.created_at)`,
          [ctx.userId],
        );
        if (n >= 5) fail('Pendant tes 14 premiers jours, tu peux ouvrir 5 nouvelles conversations par 24 h.');
      }
      const id = uuid();
      const now = new Date();
      await tx(async (c) => {
        await c.query('INSERT INTO messages (id, match_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)', [id, m.id, ctx.userId, body, now]);
        await c.query('UPDATE matches SET last_message_at = ? WHERE id = ?', [now, m.id]);
      });
      pushTo([m.other], { body: 'Tu as un nouveau message', url: `/messages/${m.id}`, tag: `msg-${m.id}` });
      return one('SELECT * FROM messages WHERE id = ?', [id]);
    },
  },

  markRead: {
    level: 'active',
    run: async (ctx, a) => {
      const m = await participant(idOf(a.id), ctx.userId);
      await q('UPDATE messages SET read_at = UTC_TIMESTAMP(3) WHERE match_id = ? AND sender_id <> ? AND read_at IS NULL', [m.id, ctx.userId]);
      return { ok: true };
    },
  },

  unmatch: {
    level: 'user',
    run: async (ctx, a) => {
      const m = await participant(idOf(a.id), ctx.userId);
      await tx(async (c) => {
        await c.query('DELETE FROM likes WHERE (liker_id = ? AND liked_id = ?) OR (liker_id = ? AND liked_id = ?)', [m.user_a, m.user_b, m.user_b, m.user_a]);
        await c.query('DELETE FROM matches WHERE id = ?', [m.id]);
      });
      return { ok: true };
    },
  },

  // ------------------------------------------------------------------ liens de partenaires
  requestPartnerLink: {
    level: 'active',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      if (id === ctx.userId) fail('Action impossible.');
      const label = oneOf(a.label ?? 'partenaire', PARTNER_LABELS, 'lien');
      if (!(await isActiveId(id)) || (await isBlockedBetween(ctx.userId, id))) fail('Ce profil n’est plus disponible.');
      const [ua, ub] = pair(ctx.userId, id);
      const r = await exec('INSERT IGNORE INTO partner_links (id, requester_id, partner_id, pair_key, label) VALUES (?, ?, ?, ?, ?)', [
        uuid(),
        ctx.userId,
        id,
        `${ua}:${ub}`,
        label,
      ]);
      if (!r.affectedRows) fail('Un lien existe déjà (ou une demande est en attente) entre vous deux.');
      return { ok: true };
    },
  },

  myPartnerLinks: {
    level: 'user',
    run: async (ctx) =>
      cleanAll(
        await q(
          `SELECT l.id, o.id AS other_id, o.display_name AS other_name, l.label, l.status, (l.partner_id = ?) AS incoming, l.created_at
           FROM partner_links l JOIN profiles o ON o.id = IF(l.requester_id = ?, l.partner_id, l.requester_id)
           WHERE l.requester_id = ? OR l.partner_id = ? ORDER BY l.created_at DESC`,
          [ctx.userId, ctx.userId, ctx.userId, ctx.userId],
        ),
      ),
  },

  acceptPartnerLink: {
    level: 'active',
    run: async (ctx, a) => {
      const r = await exec("UPDATE partner_links SET status = 'accepted', accepted_at = UTC_TIMESTAMP(3) WHERE id = ? AND partner_id = ? AND status = 'pending'", [
        idOf(a.id),
        ctx.userId,
      ]);
      if (!r.affectedRows) fail('Demande introuvable.');
      return { ok: true };
    },
  },

  removePartnerLink: {
    level: 'user',
    run: async (ctx, a) => {
      await q('DELETE FROM partner_links WHERE id = ? AND (requester_id = ? OR partner_id = ?)', [idOf(a.id), ctx.userId, ctx.userId]);
      return { ok: true };
    },
  },
};

export { ACTIVE_SQL };
