'use client';
import { ApiError } from './api';

export type Bucket = 'photos' | 'verifications' | 'community';

/** Adresse d'une image privée : le serveur vérifie à chaque affichage qui a le droit de la voir. */
export const fileUrl = (bucket: Bucket, path: string) => `/api/files/${bucket}/${path}`;

/** Compatibilité : renvoie les adresses de plusieurs fichiers. */
export async function signedUrls(bucket: Bucket, paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const p of paths.filter(Boolean)) out[p] = fileUrl(bucket, p);
  return out;
}

/**
 * Redimensionne l'image (1600 px max) et la réencode en JPEG.
 * Effet utile : les métadonnées EXIF, dont la position GPS, sont supprimées.
 */
export async function prepareImage(file: File, maxSize = 1600): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Ce fichier n’est pas une image.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Image trop lourde (20 Mo maximum).');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Format d’image non pris en charge. Essaie une photo JPEG ou PNG.');
  });
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Impossible de traiter l’image.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Impossible de traiter l’image.'))), 'image/jpeg', 0.85),
  );
}

/** Envoie une image au serveur. Renvoie la réponse de l'envoi (photo créée, chemin…). */
export async function uploadImage<T = { path: string }>(bucket: Bucket, file: File, extra: Record<string, string> = {}): Promise<T> {
  const blob = await prepareImage(file);
  const fd = new FormData();
  fd.set('bucket', bucket);
  for (const [k, v] of Object.entries(extra)) fd.set(k, v);
  fd.set('file', blob, 'image.jpg');
  let res: Response;
  try {
    res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
  } catch {
    throw new ApiError('Connexion impossible. Vérifie ton réseau.', 0);
  }
  const json = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (!res.ok || !json) throw new ApiError(json?.error ?? 'Envoi impossible.', res.status);
  return json.data as T;
}
