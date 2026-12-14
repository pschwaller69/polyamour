import type { ProfileRow } from '../core';

export interface Ctx {
  userId: string;
  email: string;
  profile: ProfileRow | null;
}

export type Level = 'public' | 'user' | 'active' | 'community' | 'team' | 'admin';
export type Handler = (ctx: Ctx, args: Record<string, unknown>) => Promise<unknown>;
export type ActionDef = { level: Level; run: Handler };
