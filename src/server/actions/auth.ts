import 'server-only';
import { headers } from 'next/headers';
import { fail } from '../core';
import { one, q } from '../db';
import { consumeAuthToken, createAuthToken, createSession, createUser, destroySession, hashPassword, rateLimit, validEmail, validPassword, verifyPassword } from '../auth';
import { mails, sendMail, siteUrl } from '../mail';
import type { ActionDef } from './types';

async function ip(): Promise<string> {
  const h = await headers();
  return (h.get('x-forwarded-for')?.split(',')[0] ?? h.get('x-real-ip') ?? 'local').trim().slice(0, 60);
}

async function mail(to: string, m: { subject: string; text: string; button?: string }) {
  await sendMail(to, m.subject, m.text, m.button);
}

export const authActions: Record<string, ActionDef> = {
  signup: {
    level: 'public',
    run: async (_ctx, a) => {
      const email = validEmail(a.email);
      const password = validPassword(a.password);
      await rateLimit(`signup-ip:${await ip()}`, 5, 3600);
      const existing = await one<{ id: string; email_verified_at: Date | null }>('SELECT id, email_verified_at FROM users WHERE email = ?', [email]);
      if (existing) {
        // Même réponse que pour une nouvelle adresse : on ne révèle pas qui est inscrit.
        if (!existing.email_verified_at) {
          await q('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), existing.id]);
          await mail(email, mails.verify(`${siteUrl()}/confirmer?jeton=${await createAuthToken(existing.id, 'verify', 48 * 60)}`));
        } else {
          await mail(email, mails.reset(`${siteUrl()}/nouveau-mot-de-passe?jeton=${await createAuthToken(existing.id, 'reset', 60)}`));
        }
        return { ok: true };
      }
      const id = await createUser(email, password);
      await mail(email, mails.verify(`${siteUrl()}/confirmer?jeton=${await createAuthToken(id, 'verify', 48 * 60)}`));
      return { ok: true };
    },
  },

  login: {
    level: 'public',
    run: async (_ctx, a) => {
      const email = validEmail(a.email);
      await rateLimit(`login-ip:${await ip()}`, 30, 900);
      await rateLimit(`login:${email}`, 10, 900);
      const u = await one<{ id: string; password_hash: string | null; email_verified_at: Date | null }>(
        'SELECT id, password_hash, email_verified_at FROM users WHERE email = ?',
        [email],
      );
      const ok = await verifyPassword(typeof a.password === 'string' ? a.password : '', u?.password_hash ?? null);
      if (!u || !ok) fail('E-mail ou mot de passe incorrect.', 401);
      if (!u!.email_verified_at) {
        await mail(email, mails.verify(`${siteUrl()}/confirmer?jeton=${await createAuthToken(u!.id, 'verify', 48 * 60)}`));
        fail('Confirme d’abord ton adresse e-mail : nous venons de te renvoyer le lien.', 403);
      }
      await createSession(u!.id);
      return { ok: true };
    },
  },

  logout: {
    level: 'public',
    run: async () => {
      await destroySession();
      return { ok: true };
    },
  },

  /** Envoie un lien de connexion sans mot de passe. Réponse identique que le compte existe ou non. */
  magicLink: {
    level: 'public',
    run: async (_ctx, a) => {
      const email = validEmail(a.email);
      await rateLimit(`magic-ip:${await ip()}`, 10, 3600);
      await rateLimit(`magic:${email}`, 3, 3600, 'Un lien t’a déjà été envoyé récemment. Vérifie ta boîte (et les indésirables).');
      const u = await one<{ id: string }>('SELECT id FROM users WHERE email = ?', [email]);
      if (u) await mail(email, mails.magic(`${siteUrl()}/lien?jeton=${await createAuthToken(u.id, 'magic', 15)}`));
      return { ok: true };
    },
  },

  forgotPassword: {
    level: 'public',
    run: async (_ctx, a) => {
      const email = validEmail(a.email);
      await rateLimit(`forgot-ip:${await ip()}`, 10, 3600);
      await rateLimit(`forgot:${email}`, 3, 3600, 'Un lien t’a déjà été envoyé récemment. Vérifie ta boîte (et les indésirables).');
      const u = await one<{ id: string }>('SELECT id FROM users WHERE email = ?', [email]);
      if (u) await mail(email, mails.reset(`${siteUrl()}/nouveau-mot-de-passe?jeton=${await createAuthToken(u.id, 'reset', 60)}`));
      return { ok: true };
    },
  },

  resetPassword: {
    level: 'public',
    run: async (_ctx, a) => {
      const password = validPassword(a.password);
      await rateLimit(`reset-ip:${await ip()}`, 20, 3600);
      const userId = await consumeAuthToken(a.token, 'reset');
      await q('UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(3)) WHERE id = ?', [
        await hashPassword(password),
        userId,
      ]);
      await q('DELETE FROM sessions WHERE user_id = ?', [userId]);
      await createSession(userId);
      return { ok: true };
    },
  },

  confirmEmail: {
    level: 'public',
    run: async (_ctx, a) => {
      await rateLimit(`confirm-ip:${await ip()}`, 30, 3600);
      const userId = await consumeAuthToken(a.token, 'verify');
      await q('UPDATE users SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(3)) WHERE id = ?', [userId]);
      await createSession(userId);
      return { ok: true };
    },
  },

  magicLogin: {
    level: 'public',
    run: async (_ctx, a) => {
      await rateLimit(`magic-login-ip:${await ip()}`, 30, 3600);
      const userId = await consumeAuthToken(a.token, 'magic');
      await q('UPDATE users SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(3)) WHERE id = ?', [userId]);
      await createSession(userId);
      return { ok: true };
    },
  },

  changePassword: {
    level: 'user',
    run: async (ctx, a) => {
      const password = validPassword(a.password);
      await q('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), ctx.userId]);
      return { ok: true };
    },
  },
};
