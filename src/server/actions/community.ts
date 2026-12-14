import 'server-only';
import { AVATAR_SQL, cleanAll, clean, fail, idOf, intOf, isTeam, NOT_BLOCKED_SQL, oneOf, REPORT_REASONS, str, countSince } from '../core';
import { checkPath, removeFile } from '../files';
import { exec, one, q, tx, uuid } from '../db';
import type { ActionDef } from './types';

const AUTHOR_COLS = (a: string) => `${a}.display_name AS author_name, ${AVATAR_SQL(`${a}.id`)} AS author_photo, ${a}.verified AS author_verified,
  (${a}.role IN ('moderator', 'admin')) AS author_team`;

export const communityActions: Record<string, ActionDef> = {
  groups: {
    level: 'community',
    run: async (ctx) => {
      const groups = cleanAll(await q('SELECT * FROM community_groups WHERE archived = 0 ORDER BY kind, name'));
      const mine = (await q<{ group_id: string }>('SELECT group_id FROM group_members WHERE user_id = ?', [ctx.userId])).map((r) => r.group_id);
      return { groups, mine };
    },
  },

  group: {
    level: 'community',
    run: async (ctx, a) => {
      const slug = str(a.slug, 60, 'groupe');
      const g = await one<{ id: string }>('SELECT * FROM community_groups WHERE slug = ?', [slug]);
      if (!g) return null;
      const [mem, count] = await Promise.all([
        one('SELECT 1 AS x FROM group_members WHERE group_id = ? AND user_id = ?', [g.id, ctx.userId]),
        countSince('SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?', [g.id]),
      ]);
      return { group: clean(g as Record<string, unknown>), member: !!mem, members: count };
    },
  },

  joinGroup: {
    level: 'active',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      if (a.join === false) await q('DELETE FROM group_members WHERE group_id = ? AND user_id = ?', [id, ctx.userId]);
      else await q('INSERT IGNORE INTO group_members (group_id, user_id) SELECT id, ? FROM community_groups WHERE id = ? AND archived = 0', [ctx.userId, id]);
      return { ok: true };
    },
  },

  feed: {
    level: 'community',
    run: async (ctx, a) => {
      const me = ctx.userId;
      const params: unknown[] = [me];
      let where = '';
      if (a.group) {
        where += ' AND po.group_id = ?';
        params.push(idOf(a.group));
      }
      if (typeof a.before === 'string' && !Number.isNaN(Date.parse(a.before))) {
        where += ' AND po.created_at < ?';
        params.push(new Date(a.before));
      }
      params.push(me, me, intOf(a.limit, 1, 50, 20));
      const rows = await q(
        `SELECT po.id, po.author_id, ${AUTHOR_COLS('au')}, g.id AS group_id, g.name AS group_name, g.slug AS group_slug, po.body, po.image_path,
           po.created_at, po.edited_at,
           (SELECT COUNT(*) FROM post_reactions r WHERE r.post_id = po.id) AS reactions,
           EXISTS (SELECT 1 FROM post_reactions r WHERE r.post_id = po.id AND r.user_id = ?) AS my_reaction,
           (SELECT COUNT(*) FROM comments c WHERE c.post_id = po.id AND c.removed = 0 AND c.auto_hidden = 0) AS comments
         FROM posts po JOIN profiles au ON au.id = po.author_id LEFT JOIN community_groups g ON g.id = po.group_id
         WHERE po.removed = 0 AND po.auto_hidden = 0 AND au.status = 'active' ${where} AND ${NOT_BLOCKED_SQL('po.author_id')}
         ORDER BY po.created_at DESC LIMIT ?`,
        params,
      );
      return cleanAll(rows);
    },
  },

  createPost: {
    level: 'active',
    run: async (ctx, a) => {
      const body = str(a.body, 5000, 'publication').trim();
      if (!body) fail('Écris quelque chose avant de publier.');
      const group = a.group ? idOf(a.group) : null;
      if (group && !(await one('SELECT 1 AS x FROM community_groups WHERE id = ? AND archived = 0', [group]))) fail('Groupe introuvable.');
      let image: string | null = null;
      if (a.image_path) {
        image = checkPath(a.image_path);
        if (!image.startsWith(`${ctx.userId}/`)) fail('Image invalide.');
      }
      const recent = await countSince('SELECT COUNT(*) AS n FROM posts WHERE author_id = ? AND created_at > UTC_TIMESTAMP(3) - INTERVAL 1 HOUR', [ctx.userId]);
      if (recent >= 10) fail('Tu as beaucoup publié cette dernière heure : laisse respirer le fil un moment.');
      const id = uuid();
      await q('INSERT INTO posts (id, author_id, group_id, body, image_path) VALUES (?, ?, ?, ?, ?)', [id, ctx.userId, group, body, image]);
      return { id };
    },
  },

  editPost: {
    level: 'active',
    run: async (ctx, a) => {
      const body = str(a.body, 5000, 'publication').trim();
      if (!body) fail('Publication vide.');
      const r = await exec('UPDATE posts SET body = ?, edited_at = UTC_TIMESTAMP(3) WHERE id = ? AND author_id = ?', [body, idOf(a.id), ctx.userId]);
      if (!r.affectedRows) fail('Publication introuvable.');
      return { ok: true };
    },
  },

  deletePost: {
    level: 'user',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const p = await one<{ image_path: string | null }>('SELECT image_path FROM posts WHERE id = ? AND author_id = ?', [id, ctx.userId]);
      if (!p) fail('Publication introuvable.');
      await q('DELETE FROM posts WHERE id = ?', [id]);
      await removeFile('community', p!.image_path);
      return { ok: true };
    },
  },

  comments: {
    level: 'community',
    run: async (ctx, a) =>
      cleanAll(
        await q(
          `SELECT c.id, c.author_id, ${AUTHOR_COLS('au')}, c.body, c.created_at FROM comments c JOIN profiles au ON au.id = c.author_id
           WHERE c.post_id = ? AND c.removed = 0 AND c.auto_hidden = 0 AND au.status = 'active' AND ${NOT_BLOCKED_SQL('c.author_id')}
           ORDER BY c.created_at`,
          [idOf(a.post), ctx.userId, ctx.userId],
        ),
      ),
  },

  addComment: {
    level: 'active',
    run: async (ctx, a) => {
      const post = idOf(a.post);
      const body = str(a.body, 2000, 'commentaire').trim();
      if (!body) fail('Commentaire vide.');
      const ok = await one(
        `SELECT 1 AS x FROM posts p WHERE p.id = ? AND p.removed = 0 AND p.auto_hidden = 0 AND ${NOT_BLOCKED_SQL('p.author_id')}`,
        [post, ctx.userId, ctx.userId],
      );
      if (!ok) fail('Cette publication n’est plus disponible.');
      await q('INSERT INTO comments (id, post_id, author_id, body) VALUES (?, ?, ?, ?)', [uuid(), post, ctx.userId, body]);
      return { ok: true };
    },
  },

  deleteComment: {
    level: 'user',
    run: async (ctx, a) => {
      await q('DELETE FROM comments WHERE id = ? AND author_id = ?', [idOf(a.id), ctx.userId]);
      return { ok: true };
    },
  },

  react: {
    level: 'active',
    run: async (ctx, a) => {
      const post = idOf(a.post);
      if (a.on === false) await q('DELETE FROM post_reactions WHERE post_id = ? AND user_id = ?', [post, ctx.userId]);
      else await q('INSERT IGNORE INTO post_reactions (post_id, user_id) SELECT id, ? FROM posts WHERE id = ?', [ctx.userId, post]);
      return { ok: true };
    },
  },

  // ------------------------------------------------------------------ signalements
  report: {
    level: 'user',
    run: async (ctx, a) => {
      const me = ctx.userId;
      if (!ctx.profile) fail('Crée d’abord ton profil.');
      const type = oneOf(a.type, ['profile', 'photo', 'message', 'post', 'comment'] as const, 'type');
      const target = idOf(a.id);
      const reason = oneOf(a.reason, REPORT_REASONS, 'motif');
      const details = str(a.details ?? '', 2000, 'détails');
      if ((await countSince('SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? AND created_at > UTC_TIMESTAMP(3) - INTERVAL 24 HOUR', [me])) >= 20)
        fail('Trop de signalements en 24 h. Écris-nous si la situation est urgente.');

      let user: string | null = null;
      let snapshot: Record<string, unknown> = {};
      if (type === 'profile') {
        const p = await one<{ id: string; display_name: string; bio: string; motivation: string; city: string }>(
          'SELECT id, display_name, bio, motivation, city FROM profiles WHERE id = ?',
          [target],
        );
        if (p) {
          user = p.id;
          const [ua, ub] = me < p.id ? [me, p.id] : [p.id, me];
          const msgs = await q<{ sender_id: string; body: string; created_at: Date }>(
            `SELECT * FROM (SELECT x.sender_id, x.body, x.created_at FROM messages x JOIN matches m ON m.id = x.match_id
               WHERE m.user_a = ? AND m.user_b = ? ORDER BY x.created_at DESC LIMIT 30) t ORDER BY created_at`,
            [ua, ub],
          );
          snapshot = {
            display_name: p.display_name,
            bio: p.bio,
            motivation: p.motivation,
            city: p.city,
            conversation: msgs.map((x) => ({ from: x.sender_id === me ? 'signalant' : 'signale', body: x.body, at: x.created_at })),
          };
        }
      } else if (type === 'photo') {
        const p = await one<{ user_id: string; path: string }>('SELECT user_id, path FROM photos WHERE id = ?', [target]);
        if (p) [user, snapshot] = [p.user_id, { path: p.path }];
      } else if (type === 'message') {
        const m = await one<{ sender_id: string; body: string; created_at: Date }>(
          `SELECT x.sender_id, x.body, x.created_at FROM messages x JOIN matches m ON m.id = x.match_id
           WHERE x.id = ? AND (m.user_a = ? OR m.user_b = ?) AND x.sender_id <> ?`,
          [target, me, me, me],
        );
        if (m) [user, snapshot] = [m.sender_id, { body: m.body, at: m.created_at }];
      } else if (type === 'post') {
        const p = await one<{ author_id: string; body: string; image_path: string | null; created_at: Date }>(
          'SELECT author_id, body, image_path, created_at FROM posts WHERE id = ?',
          [target],
        );
        if (p) [user, snapshot] = [p.author_id, { body: p.body, image_path: p.image_path, at: p.created_at }];
      } else {
        const c = await one<{ author_id: string; body: string; post_id: string; created_at: Date }>(
          'SELECT author_id, body, post_id, created_at FROM comments WHERE id = ?',
          [target],
        );
        if (c) [user, snapshot] = [c.author_id, { body: c.body, post_id: c.post_id, at: c.created_at }];
      }
      if (!user) fail('Contenu introuvable.');
      if (user === me) fail('Tu ne peux pas te signaler toi-même.');

      const severity = ['mineur', 'menace'].includes(reason)
        ? 4
        : ['contenu_explicite', 'faux_profil', 'tromperie', 'arnaque'].includes(reason)
          ? 3
          : ['harcelement', 'insistance', 'sexe_uniquement', 'haine'].includes(reason)
            ? 2
            : 1;
      const id = uuid();
      await tx(async (c) => {
        await c.query(
          'INSERT INTO reports (id, reporter_id, target_type, target_id, target_user_id, reason, details, severity, snapshot) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [id, me, type, target, user, reason, details, severity, JSON.stringify(snapshot)],
        );
        if (type === 'post' || type === 'comment') {
          const [r] = await c.query<import('mysql2').RowDataPacket[]>(
            "SELECT COUNT(DISTINCT reporter_id) AS n FROM reports WHERE target_type = ? AND target_id = ? AND status = 'open'",
            [type, target],
          );
          if (Number(r[0].n) >= 3 || severity === 4) await c.query(`UPDATE ${type === 'post' ? 'posts' : 'comments'} SET auto_hidden = 1 WHERE id = ?`, [target]);
        }
      });
      return { id, user };
    },
  },
};

export { isTeam };
