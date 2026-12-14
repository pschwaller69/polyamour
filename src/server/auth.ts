import 'server-only';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { exec, one, q, uuid } from './db';
import { fail } from './core';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const N = 16384;
const R = 8;
const P = 1;

export const SESSION_COOKIE = 'pa_session';
const SESSION_DAYS = 30;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [algo, n, r, p, salt, hash] = stored.split('$');
  if (algo !== 'scrypt') return false;
  const expected = Buffer.from(hash, 'base64');
  const got = await scrypt(pw, Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('base64url');

export function validEmail(email: unknown): string {
  if (typeof email !== 'string') fail('Adresse e-mail invalide.');
  const e = (email as string).trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) fail('Adresse e-mail invalide.');
  return e;
}

export function validPassword(pw: unknown): string {
  if (typeof pw !== 'string' || pw.length < 10) fail('Choisis un mot de passe d’au moins 10 caractères.');
  if ((pw as string).length > 200) fail('Mot de passe trop long.');
  return pw as string;
}

// ------------------------------------------------------------------ sessions
export async function createSession(userId: string): Promise<void> {
  const t = token();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await q('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [sha256(t), userId, expires]);
  await q('UPDATE users SET last_login_at = UTC_TIMESTAMP(3) WHERE id = ?', [userId]);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, t, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIES !== '1',
    sameSite: 'lax',
    path: '/',
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await q('DELETE FROM sessions WHERE token_hash = ?', [sha256(t)]);
  jar.delete(SESSION_COOKIE);
}

export async function currentUserId(): Promise<string | null> {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (!t) return null;
  const s = await one<{ user_id: string }>('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP(3)', [sha256(t)]);
  return s?.user_id ?? null;
}

// ------------------------------------------------------------------ jetons (confirmation, réinitialisation, lien magique)
export async function createAuthToken(userId: string, kind: 'verify' | 'reset' | 'magic', minutes: number): Promise<string> {
  const t = token();
  await q('INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)', [sha256(t), userId, kind, new Date(Date.now() + minutes * 60_000)]);
  return t;
}

export async function consumeAuthToken(t: unknown, kind: 'verify' | 'reset' | 'magic'): Promise<string> {
  if (typeof t !== 'string' || t.length < 20) fail('Lien invalide.');
  const row = await one<{ user_id: string }>(
    'SELECT user_id FROM auth_tokens WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3)',
    [sha256(t as string), kind],
  );
  if (!row) fail('Ce lien a expiré ou a déjà servi. Redemande-en un nouveau.');
  await q('UPDATE auth_tokens SET used_at = UTC_TIMESTAMP(3) WHERE token_hash = ?', [sha256(t as string)]);
  return row!.user_id;
}

// ------------------------------------------------------------------ limitation de débit
export async function rateLimit(key: string, max: number, windowSec: number, message = 'Trop de tentatives. Réessaie dans quelques minutes.') {
  // Les limites par adresse IP peuvent être relâchées (tests automatiques, réseau partagé) avec IP_RATE_FACTOR.
  if (key.includes('-ip:')) max *= Math.max(1, Number(process.env.IP_RATE_FACTOR ?? 1));
  const r = await one<{ n: number }>('SELECT COUNT(*) AS n FROM rate_events WHERE rkey = ? AND created_at > UTC_TIMESTAMP(3) - INTERVAL ? SECOND', [key, windowSec]);
  if (Number(r?.n ?? 0) >= max) fail(message, 429);
  await exec('INSERT INTO rate_events (rkey) VALUES (?)', [key]);
}

export async function createUser(email: string, password: string): Promise<string> {
  const id = uuid();
  await q('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [id, email, await hashPassword(password)]);
  return id;
}
