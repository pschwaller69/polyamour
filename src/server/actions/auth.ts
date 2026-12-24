import 'server-only';
import { fail } from '../core';
import { one, q } from '../db';
import { consumeAuthToken, createAuthToken, createSession, createUser, destroySession, hashPassword, peekAuthToken, rateLimit, rateLimitIp, revokeAccess, validEmail, validPassword, verifyPassword } from '../auth';
import { mails, sendMail, siteUrl } from '../mail';
import type { ActionDef } from './types';

async function mail(to: string, m: { subject: string; text: string; button?: string }) {
  await sendMail(to, m.subject, m.text, m.button);
}

/** Prévient la personne que son mot de passe a changé. Un échec d'envoi n'annule pas le changement. */
async function passwordChanged(userId: string) {
  const u = await one<{ email: string }>('SELECT email FROM users WHERE id = ?', [userId]);
  if (u) await mail(u.email, mails.passwordChanged()).catch(() => {});
}

export const authActions: Record<string, ActionDef> = {
  signup: {
    level: 'public',
    run: async (_ctx, a) => {
      const email = validEmail(a.email);
      const password = validPassword(a.password);
      await rateLimitIp('signup', 5, 3600);
      const existing = await one<{ id: string; email_verified_at: Date | null }>('SELECT id, email_verified_at FROM users WHERE email = ?', [email]);
      if (existing) {
        // Même réponse que pour une nouvelle adresse : on ne révèle pas qui est inscrit.
        if (!existing.email_verified_at) {
          // Le mot de passe déjà choisi n'est jamais remplacé ici : sinon un tiers pourrait imposer le sien avant la confirmation.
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
      await rateLimitIp('login', 30, 900);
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
      await rateLimitIp('magic', 10, 3600);
      await rateLimit(`magic:${email}`, 3, 3600, 'Un lien t’a déjà été envoyé récemment. Vérifie ta boîte (et les indésirables).');
      const u = await one<{ id: string; email_verified_at: Date | null }>('SELECT id, email_verified_at FROM users WHERE email = ?', [email]);
      // Adresse pas encore confirmée : on renvoie la confirmation (qui demande le mot de passe) plutôt qu'un accès direct.
      if (u && !u.email_verified_at) await mail(email, mails.verify(`${siteUrl()}/confirmer?jeton=${await createAuthToken(u.id, 'verify', 48 * 60)}`));
      else if (u) await mail(email, mails.magic(`${siteUrl()}/lien?jeton=${await createAuthToken(u.id, 'magic', 15)}`));
      return { ok: true };
    },
  },

  forgotPassword: {
    level: 'public',
    run: async (_ctx, a) => {
      const email = validEmail(a.email);
      await rateLimitIp('forgot', 10, 3600);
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
      await rateLimitIp('reset', 20, 3600);
      const userId = await consumeAuthToken(a.token, 'reset');
      await q('UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(3)) WHERE id = ?', [
        await hashPassword(password),
        userId,
      ]);
      await revokeAccess(userId, false);
      await createSession(userId);
      await passwordChanged(userId);
      return { ok: true };
    },
  },

  confirmEmail: {
    level: 'public',
    run: async (_ctx, a) => {
      await rateLimitIp('confirm', 30, 3600);
      // Le mot de passe est redemandé : un compte créé par un tiers avec l'adresse de quelqu'un d'autre ne peut pas être activé à son insu.
      const pending = await peekAuthToken(a.token, 'verify');
      await rateLimit(`confirm:${pending}`, 10, 900);
      const u = await one<{ password_hash: string | null }>('SELECT password_hash FROM users WHERE id = ?', [pending]);
      if (!(await verifyPassword(typeof a.password === 'string' ? a.password : '', u?.password_hash ?? null)))
        fail('Mot de passe incorrect. Si tu ne le connais pas, utilise « Mot de passe oublié » : cela confirmera aussi ton adresse.', 401);
      const userId = await consumeAuthToken(a.token, 'verify');
      await q('UPDATE users SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP(3)) WHERE id = ?', [userId]);
      await createSession(userId);
      return { ok: true };
    },
  },

  magicLogin: {
    level: 'public',
    run: async (_ctx, a) => {
      await rateLimitIp('magic-login', 30, 3600);
      const userId = await consumeAuthToken(a.token, 'magic');
      const u = await one<{ email_verified_at: Date | null }>('SELECT email_verified_at FROM users WHERE id = ?', [userId]);
      if (!u?.email_verified_at) fail('Confirme d’abord ton adresse e-mail avec le lien reçu à l’inscription.', 403);
      await createSession(userId);
      return { ok: true };
    },
  },

  changePassword: {
    level: 'user',
    run: async (ctx, a) => {
      const password = validPassword(a.password);
      await rateLimit(`change-password:${ctx.userId}`, 10, 900);
      const u = await one<{ password_hash: string | null }>('SELECT password_hash FROM users WHERE id = ?', [ctx.userId]);
      if (!(await verifyPassword(typeof a.current === 'string' ? a.current : '', u?.password_hash ?? null))) fail('Mot de passe actuel incorrect.', 403);
      await q('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), ctx.userId]);
      await revokeAccess(ctx.userId, true);
      await passwordChanged(ctx.userId);
      return { ok: true };
    },
  },
};
