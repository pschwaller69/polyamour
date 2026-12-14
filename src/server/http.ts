import 'server-only';

/** Protection CSRF : les requêtes qui modifient des données doivent venir du site lui-même. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return req.headers.get('sec-fetch-site') !== 'cross-site';
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    const o = new URL(origin);
    if (host && o.host === host) return true;
    const site = process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
    return !!site && new URL(site).host === o.host;
  } catch {
    return false;
  }
}
