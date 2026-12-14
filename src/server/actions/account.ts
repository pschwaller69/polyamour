import 'server-only';
import {
  APPEALABLE, COUNTRIES, detectFlags, EXPERIENCES, fail, GENDERS, idOf, intOf, isActiveProfile, listOf, loadProfile, LOOKING_FOR,
  oneOf, ORIENTATIONS, str, STYLES, ageOf, clean, cleanAll, type ProfileRow,
} from '../core';
import { exec, one, q, tx, uuid } from '../db';
import { removeFile, removeUserFiles } from '../files';
import type { ActionDef, Ctx } from './types';

const own = (ctx: Ctx) => ctx.profile ?? fail('Crée d’abord ton profil.');

function profileFields(a: Record<string, unknown>) {
  const birthdate = str(a.birthdate, 10, 'date de naissance');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) fail('Date de naissance invalide.');
  if (ageOf(birthdate) < 18) fail('Polyamour est réservé aux personnes majeures.');
  if (ageOf(birthdate) > 110) fail('Date de naissance invalide.');
  const display_name = str(a.display_name, 30, 'pseudo').trim();
  if (display_name.length < 2) fail('Choisis un prénom ou pseudo.');
  const city = str(a.city, 80, 'ville').trim();
  if (!city) fail('Choisis ta ville dans la liste.');
  const lat = Number(a.lat);
  const lng = Number(a.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail('Ville invalide.');
  const relationship_status = oneOf(a.relationship_status, ['solo', 'en_relation'] as const, 'situation');
  return {
    display_name,
    birthdate,
    gender: oneOf(a.gender, GENDERS, 'genre'),
    orientation: a.orientation ? oneOf(a.orientation, ORIENTATIONS, 'orientation') : null,
    pronouns: str(a.pronouns, 20, 'pronoms').trim() || null,
    bio: str(a.bio, 2000, 'présentation').trim(),
    boundaries: str(a.boundaries, 1000, 'limites').trim(),
    city,
    country: oneOf(a.country ?? 'FR', COUNTRIES, 'pays'),
    lat: Math.round(lat * 100) / 100,
    lng: Math.round(lng * 100) / 100,
    looking_for: listOf(a.looking_for ?? [], LOOKING_FOR, 'intentions'),
    relationship_status,
    partners_count: relationship_status === 'solo' ? 0 : intOf(a.partners_count, 1, 20, 1),
    partners_informed: relationship_status === 'solo' ? 'sans_objet' : oneOf(a.partners_informed, ['oui', 'non'] as const, 'partenaires au courant'),
    relationship_style: listOf(a.relationship_style ?? [], STYLES, 'style relationnel'),
    experience: oneOf(a.experience ?? 'debut', EXPERIENCES, 'expérience'),
    scenario_answer: str(a.scenario_answer, 1000, 'mise en situation').trim(),
    motivation: str(a.motivation, 3000, 'motivation').trim(),
    match_enabled: a.match_enabled === undefined ? true : Boolean(a.match_enabled),
  };
}

function computeFlags(old: string[], f: { display_name: string; bio: string; motivation: string; scenario_answer: string; boundaries: string }) {
  const flags = detectFlags([f.display_name, f.bio, f.motivation, f.scenario_answer, f.boundaries].join(' '));
  if (f.motivation && f.motivation === f.scenario_answer) flags.push('copier_coller');
  const fresh = flags.filter((x) => !old.includes(x));
  return fresh.length ? { flags: Array.from(new Set([...old, ...flags])), changed: true } : { flags: old, changed: false };
}

/**
 * Premier·es admins : les adresses listées dans la variable ADMIN_EMAILS (séparées par des virgules)
 * reçoivent le rôle admin, et leur profil est validé d'office s'il était en attente.
 */
async function promoteFirstAdmins(userId: string, email: string, p: ProfileRow) {
  const list = (process.env.ADMIN_EMAILS ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!list.includes(email.toLowerCase())) return;
  // Le rôle peut être donné avant l'envoi du dossier (brouillon) : le profil est validé dès qu'il passe en attente.
  const promote = p.role !== 'admin';
  const activate = ['pending', 'needs_info'].includes(p.status);
  if (!promote && !activate) return;
  await tx(async (c) => {
    if (promote) {
      await c.query("UPDATE profiles SET role = 'admin' WHERE id = ?", [userId]);
      await c.query("INSERT INTO moderation_log (moderator_id, action, target_user_id, target_type, target_id, note) VALUES (NULL, 'role_admin', ?, 'profile', ?, 'ADMIN_EMAILS')", [userId, userId]);
    }
    if (activate) {
      await c.query("UPDATE profiles SET status = 'active', activated_at = COALESCE(activated_at, UTC_TIMESTAMP(3)) WHERE id = ?", [userId]);
      await c.query("UPDATE photos SET status = 'approved', reviewed_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND status = 'pending'", [userId]);
    }
  });
}

export function publicProfile(p: ProfileRow | null) {
  return p;
}

export const accountActions: Record<string, ActionDef> = {
  me: {
    level: 'user',
    run: async (ctx) => {
      if (ctx.profile) {
        await q(
          `UPDATE profiles SET last_seen_at = UTC_TIMESTAMP(3),
             status = IF(status = 'suspended' AND suspended_until <= UTC_TIMESTAMP(3), 'active', status),
             suspended_until = IF(status = 'active', NULL, suspended_until)
           WHERE id = ?`,
          [ctx.userId],
        );
      }
      if (ctx.profile) await promoteFirstAdmins(ctx.userId, ctx.email, ctx.profile);
      return { userId: ctx.userId, email: ctx.email, profile: await loadProfile(ctx.userId) };
    },
  },

  /** Crée ou met à jour son profil (champs modifiables par le membre uniquement). */
  saveProfile: {
    level: 'user',
    run: async (ctx, a) => {
      const f = profileFields(a);
      const p = ctx.profile;
      if (p && ['banned', 'refused'].includes(p.status)) fail('Ton compte ne permet plus de modifier ton profil.');
      const consent = a.accept_charter === true;
      if (!p) {
        if (!consent) fail('La charte, les CGU et le consentement sont obligatoires.');
        await q(
          `INSERT INTO profiles (id, display_name, birthdate, gender, orientation, pronouns, bio, boundaries, city, country, lat, lng,
             looking_for, relationship_status, partners_count, partners_informed, relationship_style, experience, scenario_answer, motivation,
             match_enabled, review_flags, charter_accepted_at, sensitive_data_consent_at, terms_accepted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))`,
          [ctx.userId, f.display_name, f.birthdate, f.gender, f.orientation, f.pronouns, f.bio, f.boundaries, f.city, f.country, f.lat, f.lng,
            JSON.stringify(f.looking_for), f.relationship_status, f.partners_count, f.partners_informed, JSON.stringify(f.relationship_style),
            f.experience, f.scenario_answer, f.motivation, f.match_enabled ? 1 : 0],
        );
        return loadProfile(ctx.userId);
      }
      const birthdate = p.status === 'draft' ? f.birthdate : p.birthdate;
      const { flags, changed } = computeFlags(p.review_flags, f);
      await q(
        `UPDATE profiles SET display_name = ?, birthdate = ?, gender = ?, orientation = ?, pronouns = ?, bio = ?, boundaries = ?, city = ?, country = ?,
           lat = ?, lng = ?, looking_for = ?, relationship_status = ?, partners_count = ?, partners_informed = ?, relationship_style = ?,
           experience = ?, scenario_answer = IF(? = '', scenario_answer, ?), motivation = IF(? = '', motivation, ?), match_enabled = ?,
           review_flags = ?, auto_flagged_at = IF(?, UTC_TIMESTAMP(3), auto_flagged_at),
           charter_accepted_at = COALESCE(charter_accepted_at, IF(?, UTC_TIMESTAMP(3), NULL)),
           sensitive_data_consent_at = COALESCE(sensitive_data_consent_at, IF(?, UTC_TIMESTAMP(3), NULL)),
           terms_accepted_at = COALESCE(terms_accepted_at, IF(?, UTC_TIMESTAMP(3), NULL)),
           updated_at = UTC_TIMESTAMP(3)
         WHERE id = ?`,
        [f.display_name, birthdate, f.gender, f.orientation, f.pronouns, f.bio, f.boundaries, f.city, f.country, f.lat, f.lng,
          JSON.stringify(f.looking_for), f.relationship_status, f.partners_count, f.partners_informed, JSON.stringify(f.relationship_style),
          f.experience, f.scenario_answer, f.scenario_answer, f.motivation, f.motivation, f.match_enabled ? 1 : 0,
          JSON.stringify(flags), changed && p.status === 'active' ? 1 : 0, consent ? 1 : 0, consent ? 1 : 0, consent ? 1 : 0, ctx.userId],
      );
      return loadProfile(ctx.userId);
    },
  },

  /** Envoie le dossier à la modération. */
  submitProfile: {
    level: 'user',
    run: async (ctx) => {
      const p = own(ctx);
      if (!['draft', 'needs_info'].includes(p.status)) fail('Ton dossier a déjà été envoyé.');
      if (!p.charter_accepted_at || !p.sensitive_data_consent_at || !p.terms_accepted_at) fail('La charte, les CGU et le consentement sont obligatoires.');
      if (!p.looking_for.length) fail('Indique ce que tu cherches.');
      if (p.motivation.trim().length < 15) fail('Dis-nous en une phrase ce que tu viens chercher ici.');
      if (p.relationship_status === 'en_relation' && p.partners_informed !== 'oui') fail('Sur Polyamour, tes partenaires actuel·les doivent être au courant de ta démarche.');
      const n = await one<{ n: number }>("SELECT COUNT(*) AS n FROM photos WHERE user_id = ? AND status <> 'rejected'", [ctx.userId]);
      if (!Number(n?.n)) fail('Ajoute au moins une photo où ton visage est visible.');
      const { flags } = computeFlags(p.review_flags, p);
      await q("UPDATE profiles SET status = 'pending', submitted_at = UTC_TIMESTAMP(3), moderator_message = NULL, review_flags = ? WHERE id = ?", [
        JSON.stringify(flags),
        ctx.userId,
      ]);
      return loadProfile(ctx.userId);
    },
  },

  setPreferences: {
    level: 'user',
    run: async (ctx, a) => {
      const p = own(ctx);
      const min = intOf(a.pref_min_age, 18, 99, p.pref_min_age);
      const max = intOf(a.pref_max_age, 18, 99, p.pref_max_age);
      const lookingFor = a.pref_looking_for === undefined ? p.pref_looking_for : listOf(a.pref_looking_for ?? [], LOOKING_FOR, 'intentions');
      const genders = a.pref_genders === undefined ? p.pref_genders : listOf(a.pref_genders ?? [], GENDERS, 'genres');
      const situation = a.pref_situation === undefined ? p.pref_situation : a.pref_situation ? oneOf(a.pref_situation, ['solo', 'en_relation'] as const, 'situation') : null;
      const theme = a.theme === undefined ? p.theme : a.theme ? oneOf(a.theme, ['light', 'dark'] as const, 'thème') : null;
      await q(
        `UPDATE profiles SET pref_min_age = ?, pref_max_age = ?, pref_distance_km = ?, pref_looking_for = ?, pref_genders = ?, pref_situation = ?,
           theme = ?, hidden = ?, match_enabled = ? WHERE id = ?`,
        [
        Math.min(min, max),
        Math.max(min, max),
        a.pref_distance_km === undefined ? p.pref_distance_km : a.pref_distance_km === 0 ? 0 : intOf(a.pref_distance_km, 5, 200, p.pref_distance_km || 50),
        JSON.stringify(lookingFor ?? []),
        JSON.stringify(genders ?? []),
        situation,
        theme,
        a.hidden === undefined ? p.hidden : Boolean(a.hidden),
        a.match_enabled === undefined ? p.match_enabled : Boolean(a.match_enabled),
        ctx.userId,
        ],
      );
      return loadProfile(ctx.userId);
    },
  },

  myPhotos: {
    level: 'user',
    run: async (ctx) => cleanAll(await q('SELECT * FROM photos WHERE user_id = ? ORDER BY position, created_at', [ctx.userId])),
  },

  deletePhoto: {
    level: 'user',
    run: async (ctx, a) => {
      const id = idOf(a.id);
      const ph = await one<{ path: string }>('SELECT path FROM photos WHERE id = ? AND user_id = ?', [id, ctx.userId]);
      if (!ph) fail('Photo introuvable.');
      await q('DELETE FROM photos WHERE id = ?', [id]);
      await removeFile('photos', ph!.path);
      return { ok: true };
    },
  },

  reorderPhotos: {
    level: 'user',
    run: async (ctx, a) => {
      if (!Array.isArray(a.ids)) fail('Liste invalide.');
      const ids = (a.ids as unknown[]).map((x) => idOf(x));
      await tx(async (c) => {
        for (let i = 0; i < ids.length; i++) await c.query('UPDATE photos SET position = ? WHERE id = ? AND user_id = ?', [i, ids[i], ctx.userId]);
      });
      return { ok: true };
    },
  },

  myVerification: {
    level: 'user',
    run: async (ctx) =>
      one('SELECT id, gesture, status FROM verification_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [ctx.userId]),
  },

  requestVerification: {
    level: 'user',
    run: async (ctx) => {
      own(ctx);
      const existing = await one("SELECT id, gesture, status FROM verification_requests WHERE user_id = ? AND status IN ('awaiting_photo', 'pending') ORDER BY created_at DESC LIMIT 1", [
        ctx.userId,
      ]);
      if (existing) return existing;
      const gestures = [
        'la main droite ouverte à côté du visage',
        'le pouce levé de la main gauche',
        'deux doigts en V près de la joue',
        'la main posée sur le front',
        'l’index pointé vers le haut',
        'un cœur avec les deux mains',
        'trois doigts levés de la main droite',
      ];
      const id = uuid();
      const gesture = gestures[Math.floor(Math.random() * gestures.length)];
      await q('INSERT INTO verification_requests (id, user_id, gesture) VALUES (?, ?, ?)', [id, ctx.userId, gesture]);
      return { id, gesture, status: 'awaiting_photo' };
    },
  },

  myNotices: {
    level: 'user',
    run: async (ctx) => {
      const rows = await q('SELECT * FROM member_notices WHERE user_id = ? ORDER BY created_at DESC', [ctx.userId]);
      await q('UPDATE member_notices SET read_at = UTC_TIMESTAMP(3) WHERE user_id = ? AND read_at IS NULL', [ctx.userId]);
      return rows;
    },
  },

  appealNotice: {
    level: 'user',
    run: async (ctx, a) => {
      const text = str(a.text, 2000, 'recours').trim();
      if (text.length < 10) fail('Explique ton recours en quelques phrases.');
      const r = await exec(
        `UPDATE member_notices SET appeal = ?, appeal_at = UTC_TIMESTAMP(3), appeal_status = 'pending'
         WHERE id = ? AND user_id = ? AND appeal_at IS NULL AND kind IN (${APPEALABLE.map(() => '?').join(',')})`,
        [text, idOf(a.id), ctx.userId, ...APPEALABLE],
      );
      if (!r.affectedRows) fail('Recours impossible sur cet avis (déjà contesté ou non contestable).');
      return { ok: true };
    },
  },

  block: {
    level: 'user',
    run: async (ctx, a) => {
      const other = idOf(a.id);
      if (other === ctx.userId) fail('Action impossible.');
      own(ctx);
      await tx(async (c) => {
        await c.query('INSERT IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)', [ctx.userId, other]);
        const [ua, ub] = [ctx.userId, other].sort();
        await c.query('DELETE FROM matches WHERE user_a = ? AND user_b = ?', [ua, ub]);
        await c.query('DELETE FROM likes WHERE (liker_id = ? AND liked_id = ?) OR (liker_id = ? AND liked_id = ?)', [ctx.userId, other, other, ctx.userId]);
        await c.query('DELETE FROM partner_links WHERE (requester_id = ? AND partner_id = ?) OR (requester_id = ? AND partner_id = ?)', [ctx.userId, other, other, ctx.userId]);
      });
      return { ok: true };
    },
  },

  unblock: {
    level: 'user',
    run: async (ctx, a) => {
      await q('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?', [ctx.userId, idOf(a.id)]);
      return { ok: true };
    },
  },

  myBlocks: {
    level: 'user',
    run: async (ctx) =>
      q('SELECT b.blocked_id, p.display_name, b.created_at FROM blocks b JOIN profiles p ON p.id = b.blocked_id WHERE b.blocker_id = ? ORDER BY b.created_at DESC', [ctx.userId]),
  },

  myReports: {
    level: 'user',
    run: async (ctx) => q('SELECT id, reason, status, created_at FROM reports WHERE reporter_id = ? ORDER BY created_at DESC LIMIT 20', [ctx.userId]),
  },

  pushSubscribe: {
    level: 'user',
    run: async (ctx, a) => {
      own(ctx);
      const endpoint = str(a.endpoint, 700, 'endpoint');
      if (!endpoint.startsWith('https://')) fail('Abonnement invalide.');
      await q(
        'INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth) VALUES (UUID(), ?, ?, ?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), p256dh = VALUES(p256dh), auth = VALUES(auth)',
        [ctx.userId, endpoint, str(a.p256dh, 200, 'clé'), str(a.auth, 100, 'clé')],
      );
      return { ok: true };
    },
  },

  pushConfig: {
    level: 'public',
    run: async () => ({ key: process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null }),
  },

  pushUnsubscribe: {
    level: 'user',
    run: async (ctx, a) => {
      await q('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?', [ctx.userId, str(a.endpoint, 700, 'endpoint')]);
      return { ok: true };
    },
  },

  exportData: {
    level: 'user',
    run: async (ctx) => {
      const id = ctx.userId;
      const matches = await q<{ id: string; created_at: Date }>('SELECT id, created_at FROM matches WHERE user_a = ? OR user_b = ?', [id, id]);
      const convos = await Promise.all(
        matches.map(async (m) => ({
          match: m.id,
          le: m.created_at,
          messages: (await q<{ sender_id: string; body: string; created_at: Date }>('SELECT sender_id, body, created_at FROM messages WHERE match_id = ? ORDER BY created_at', [m.id])).map(
            (x) => ({ de_moi: x.sender_id === id, texte: x.body, le: x.created_at }),
          ),
        })),
      );
      const user = await one('SELECT email, created_at FROM users WHERE id = ?', [id]);
      return {
        exporte_le: new Date(),
        compte: user,
        profil: await loadProfile(id),
        photos: await q('SELECT id, position, status, rejection_reason, created_at FROM photos WHERE user_id = ?', [id]),
        verifications: await q('SELECT status, created_at, decided_at FROM verification_requests WHERE user_id = ?', [id]),
        likes_donnes: await q('SELECT liked_id AS membre, created_at AS le FROM likes WHERE liker_id = ?', [id]),
        matchs: convos,
        liens_partenaires: await q('SELECT * FROM partner_links WHERE requester_id = ? OR partner_id = ?', [id, id]),
        blocages: await q('SELECT blocked_id AS membre, created_at AS le FROM blocks WHERE blocker_id = ?', [id]),
        publications: await q('SELECT id, body, group_id, created_at, removed FROM posts WHERE author_id = ?', [id]),
        commentaires: await q('SELECT id, post_id, body, created_at, removed FROM comments WHERE author_id = ?', [id]),
        groupes: (await q<{ name: string }>('SELECT g.name FROM group_members gm JOIN community_groups g ON g.id = gm.group_id WHERE gm.user_id = ?', [id])).map((g) => g.name),
        signalements_faits: await q('SELECT reason AS motif, status AS statut, created_at AS le FROM reports WHERE reporter_id = ?', [id]),
        avis_de_moderation: await q('SELECT kind, message, created_at, appeal, appeal_status, appeal_answer FROM member_notices WHERE user_id = ?', [id]),
      };
    },
  },

  deleteAccount: {
    level: 'user',
    run: async (ctx) => {
      await removeUserFiles(ctx.userId);
      // Les images jointes aux publications sont dans le dossier du membre : déjà supprimées.
      await q('DELETE FROM users WHERE id = ?', [ctx.userId]);
      return { ok: true };
    },
  },
};

export { isActiveProfile, clean };
