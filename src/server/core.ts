import 'server-only';
import { one, q } from './db';

export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export const fail = (message: string, status = 400): never => {
  throw new AppError(message, status);
};

export type ProfileRow = {
  id: string;
  display_name: string;
  birthdate: string;
  gender: string;
  orientation: string | null;
  pronouns: string | null;
  bio: string;
  boundaries: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  looking_for: string[];
  relationship_status: string;
  partners_count: number;
  partners_informed: string;
  relationship_style: string[];
  experience: string;
  scenario_answer: string;
  motivation: string;
  charter_accepted_at: Date | null;
  sensitive_data_consent_at: Date | null;
  terms_accepted_at: Date | null;
  status: string;
  suspended_until: Date | null;
  role: string;
  verified: boolean;
  review_flags: string[];
  auto_flagged_at: Date | null;
  moderator_message: string | null;
  submitted_at: Date | null;
  activated_at: Date | null;
  match_enabled: boolean;
  hidden: boolean;
  pref_min_age: number;
  pref_max_age: number;
  pref_distance_km: number;
  pref_looking_for: string[];
  pref_genders: string[];
  pref_situation: string | null;
  theme: string | null;
  created_at: Date;
  updated_at: Date;
  last_seen_at: Date;
};

export function parseList(v: unknown): string[] {
  if (Array.isArray(v)) return v as string[];
  if (typeof v !== 'string' || !v) return [];
  try {
    const x = JSON.parse(v);
    return Array.isArray(x) ? x.map(String) : [];
  } catch {
    return [];
  }
}

const BOOL_COLS = ['verified', 'match_enabled', 'hidden', 'removed', 'auto_hidden', 'archived', 'my_reaction', 'author_verified', 'author_team', 'is_team', 'incoming'];
const LIST_COLS = ['looking_for', 'relationship_style', 'review_flags', 'pref_looking_for', 'pref_genders'];

/** Convertit une ligne MySQL (JSON texte, TINYINT) en objet JS propre. */
export function clean<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...row };
  for (const c of BOOL_COLS) if (c in out && out[c] !== null) out[c] = Boolean(Number(out[c]));
  for (const c of LIST_COLS) if (c in out) out[c] = parseList(out[c]);
  if ('snapshot' in out && typeof out.snapshot === 'string') {
    try {
      out.snapshot = JSON.parse(out.snapshot as string);
    } catch {
      out.snapshot = {};
    }
  }
  for (const k of Object.keys(out)) {
    if (typeof out[k] === 'bigint') out[k] = Number(out[k]);
  }
  return out as T;
}

export const cleanAll = <T>(rows: Record<string, unknown>[]) => rows.map((r) => clean<T>(r));

export async function loadProfile(id: string): Promise<ProfileRow | null> {
  const r = await one<Record<string, unknown>>('SELECT * FROM profiles WHERE id = ?', [id]);
  return r ? clean<ProfileRow>(r) : null;
}

export function ageOf(birthdate: string, now = new Date()): number {
  const [y, m, d] = birthdate.split('-').map(Number);
  let a = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) a--;
  return a;
}

export function isActiveProfile(p: Pick<ProfileRow, 'status' | 'suspended_until'> | null): boolean {
  if (!p) return false;
  if (p.status === 'active') return true;
  return p.status === 'suspended' && !!p.suspended_until && new Date(p.suspended_until) <= new Date();
}

export function isTeam(p: Pick<ProfileRow, 'role' | 'status'> | null): boolean {
  return !!p && (p.role === 'moderator' || p.role === 'admin') && !['banned', 'refused'].includes(p.status);
}

export function isAdmin(p: Pick<ProfileRow, 'role' | 'status'> | null): boolean {
  return !!p && p.role === 'admin' && !['banned', 'refused'].includes(p.status);
}

/** SQL : le profil d'alias `alias` est actif (suspension expirée comprise). */
export const ACTIVE_SQL = (alias: string) =>
  `(${alias}.status = 'active' OR (${alias}.status = 'suspended' AND ${alias}.suspended_until IS NOT NULL AND ${alias}.suspended_until <= UTC_TIMESTAMP(3)))`;

/** SQL : pas de blocage entre ? et la colonne donnée (1 paramètre : l'identifiant du membre courant, deux fois). */
export const NOT_BLOCKED_SQL = (col: string) =>
  `NOT EXISTS (SELECT 1 FROM blocks bk WHERE (bk.blocker_id = ? AND bk.blocked_id = ${col}) OR (bk.blocked_id = ? AND bk.blocker_id = ${col}))`;

export async function isBlockedBetween(a: string, b: string): Promise<boolean> {
  return !!(await one('SELECT 1 AS x FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1', [a, b, b, a]));
}

export async function isActiveId(id: string): Promise<boolean> {
  return isActiveProfile(await one<ProfileRow>('SELECT status, suspended_until FROM profiles WHERE id = ?', [id]));
}

/** Première photo validée (sous-requête SQL). */
export const AVATAR_SQL = (col: string) =>
  `(SELECT ph.path FROM photos ph WHERE ph.user_id = ${col} AND ph.status = 'approved' ORDER BY ph.position, ph.created_at LIMIT 1)`;

export const AGE_SQL = (col: string) => `TIMESTAMPDIFF(YEAR, ${col}, UTC_DATE())`;

export function kmBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/** Distance affichée : arrondie à 5 km pour ne jamais révéler de position précise. */
export const fuzzyKm = (km: number) => Math.max(5, Math.ceil(km / 5) * 5);

export async function countSince(sql: string, params: unknown[]): Promise<number> {
  const r = await one<{ n: number }>(sql, params);
  return Number(r?.n ?? 0);
}

export async function logModeration(moderatorId: string | null, action: string, targetUser: string | null, targetType: string | null, targetId: string | null, note: string | null) {
  await q('INSERT INTO moderation_log (moderator_id, action, target_user_id, target_type, target_id, note) VALUES (?, ?, ?, ?, ?, ?)', [
    moderatorId,
    action,
    targetUser,
    targetType,
    targetId,
    note,
  ]);
}

export async function notifyMember(userId: string, kind: string, message: string) {
  await q('INSERT INTO member_notices (id, user_id, kind, message) VALUES (UUID(), ?, ?, ?)', [userId, kind, message]);
}

// ------------------------------------------------------------------ validation des entrées
export const str = (v: unknown, max: number, field = 'texte'): string => {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') fail(`Champ ${field} invalide.`);
  if ((v as string).length > max) fail(`Le champ ${field} est trop long (${max} caractères maximum).`);
  return v as string;
};
export const oneOf = <T extends string>(v: unknown, allowed: readonly T[], field: string): T => {
  if (!allowed.includes(v as T)) fail(`Valeur invalide pour ${field}.`);
  return v as T;
};
export const listOf = (v: unknown, allowed: readonly string[], field: string): string[] => {
  if (!Array.isArray(v)) fail(`Liste invalide pour ${field}.`);
  const arr = v as unknown[];
  if (arr.some((x) => !allowed.includes(x as string))) fail(`Valeur invalide pour ${field}.`);
  return Array.from(new Set(arr as string[]));
};
export const idOf = (v: unknown, field = 'identifiant'): string => {
  if (typeof v !== 'string' || !/^[0-9a-f-]{36}$/i.test(v)) fail(`${field} invalide.`);
  return (v as string).toLowerCase();
};
export const intOf = (v: unknown, min: number, max: number, def: number): number => {
  const n = v === undefined || v === null || v === '' ? def : Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
};

export const GENDERS = ['femme', 'homme', 'non_binaire', 'genderfluid', 'agenre', 'autre'] as const;
export const ORIENTATIONS = ['hetero', 'bi', 'pan', 'gay', 'lesbienne', 'queer', 'ace', 'en_questionnement', 'autre'] as const;
export const COUNTRIES = ['FR', 'BE', 'CH', 'CA', 'LU', 'MC', 'AUTRE'] as const;
export const LOOKING_FOR = ['relation_durable', 'relation_secondaire', 'trouple', 'amitie', 'communaute'] as const;
export const STYLES = ['hierarchique', 'non_hierarchique', 'anarchie_relationnelle', 'solo_poly', 'kitchen_table', 'parallele', 'trouple', 'polycule', 'en_decouverte'] as const;
export const EXPERIENCES = ['curieux', 'debut', 'quelques_annees', 'experimente'] as const;
export const PARTNER_LABELS = ['partenaire', 'partenaire_principal', 'nesting', 'amoureux', 'compagnon', 'metamour', 'ami_proche'] as const;
export const REPORT_REASONS = ['sexe_uniquement', 'contenu_explicite', 'harcelement', 'insistance', 'faux_profil', 'tromperie', 'mineur', 'menace', 'haine', 'arnaque', 'spam', 'autre'] as const;
export const APPEALABLE = ['refus', 'avertissement', 'suspension', 'bannissement', 'contenu_retire', 'photo_refusee'];

// ------------------------------------------------------------------ signaux automatiques
export function detectFlags(text: string): string[] {
  const t = text.toLowerCase();
  const flags: string[] = [];
  if (/(plans? ?cul|\bpc\b|plan d.un soir|coup d.un soir|sans lendemain|juste (du |pour le )?(sexe|cul|fun)|\bcul\b|baise|baiser|sex ?friend|\bnsfw\b|\bnudes?\b|\bfwb\b|\bons\b)/u.test(t)) flags.push('mots_sexuels');
  if (/(libertin|[ée]changis|swing|candaulis|cuckold|\bcuck\b|gang ?bang|\btrio\b|plan [àa] (3|trois))/u.test(t)) flags.push('libertinage');
  if (/(onlyfans|\bmym\b|escort|tarif|rémun|remun|cadeaux? contre|massage (érotique|tantrique|naturiste))/u.test(t)) flags.push('commercial');
  if (/(snap(chat)?|whats ?app|telegram|insta(gram)?|\bkik\b|\b0[67][ .-]?\d\d|\+33|\+32|\+41|@[a-z0-9_.]+\.(com|fr))/u.test(t)) flags.push('contact_externe');
  return flags;
}
