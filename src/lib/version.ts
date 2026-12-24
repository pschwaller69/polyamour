export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '';
export const APP_COMMIT = process.env.NEXT_PUBLIC_APP_COMMIT ?? '';
export const APP_BUILT_AT = process.env.NEXT_PUBLIC_APP_BUILT_AT ?? '';

/** Ex. « Version 1.1.0 · a1b2c3d · 14/12/2026 14:30 » (heure de Paris). */
export function versionLabel(): string {
  const parts = [`Version ${APP_VERSION}`];
  if (APP_COMMIT) parts.push(APP_COMMIT);
  if (APP_BUILT_AT)
    parts.push(
      new Date(APP_BUILT_AT).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }),
    );
  return parts.join(' · ');
}
