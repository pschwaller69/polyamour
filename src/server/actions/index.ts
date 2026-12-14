import 'server-only';
import { AppError, isActiveProfile, isAdmin, isTeam, loadProfile } from '../core';
import { currentUserId } from '../auth';
import { ensureMigrated, one } from '../db';
import { accountActions } from './account';
import { authActions } from './auth';
import { communityActions } from './community';
import { moderationActions } from './moderation';
import { socialActions } from './social';
import type { ActionDef, Ctx } from './types';

export const ACTIONS: Record<string, ActionDef> = {
  ...authActions,
  ...accountActions,
  ...socialActions,
  ...communityActions,
  ...moderationActions,
};

/** Contexte de la personne connectée (ou null). */
export async function loadContext(): Promise<Ctx | null> {
  const userId = await currentUserId();
  if (!userId) return null;
  const u = await one<{ email: string }>('SELECT email FROM users WHERE id = ?', [userId]);
  if (!u) return null;
  return { userId, email: u.email, profile: await loadProfile(userId) };
}

export async function runAction(name: string, args: Record<string, unknown>): Promise<unknown> {
  const def = Object.prototype.hasOwnProperty.call(ACTIONS, name) ? ACTIONS[name] : undefined;
  if (!def) throw new AppError('Action inconnue.', 404);
  await ensureMigrated();
  if (def.level === 'public') return def.run({ userId: '', email: '', profile: null }, args);
  const ctx = await loadContext();
  if (!ctx) {
    if (name === 'me') return null; // visiteur non connecté : pas une erreur
    throw new AppError('Connexion requise.', 401);
  }
  const p = ctx.profile;
  const allowed =
    def.level === 'user' ||
    (def.level === 'active' && isActiveProfile(p)) ||
    (def.level === 'community' && (isActiveProfile(p) || isTeam(p))) ||
    (def.level === 'team' && isTeam(p)) ||
    (def.level === 'admin' && isAdmin(p));
  if (!allowed) {
    throw new AppError(def.level === 'team' || def.level === 'admin' ? 'Réservé à l’équipe de modération.' : 'Ton profil n’est pas actif pour le moment.', 403);
  }
  return def.run(ctx, args);
}
