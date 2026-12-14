'use client';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Appelle une action du serveur. Lève une ApiError avec un message en français en cas d'échec. */
export async function call<T = unknown>(action: string, args: Record<string, unknown> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/rpc/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Connexion impossible. Vérifie ton réseau.', 0);
  }
  const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (!res.ok || !json) throw new ApiError(json?.error ?? 'Une erreur est survenue. Réessaie dans un instant.', res.status);
  return json.data as T;
}

/** Version qui ne lève pas d'exception : { data, error }. */
export async function tryCall<T = unknown>(action: string, args: Record<string, unknown> = {}): Promise<{ data: T | null; error: string | null }> {
  try {
    return { data: await call<T>(action, args), error: null };
  } catch (e) {
    return { data: null, error: errorMessage(e) };
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'object' && e && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}
