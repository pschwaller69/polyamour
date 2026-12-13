'use client';
import { supabase } from './supabase';

export type Bucket = 'photos' | 'verifications' | 'community';

const cache = new Map<string, { url: string; expires: number }>();
const TTL = 60 * 60; // liens signés valables 1 h

/** Renvoie des liens temporaires pour des fichiers privés (mis en cache). */
export async function signedUrls(bucket: Bucket, paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const missing: string[] = [];
  const now = Date.now();
  for (const p of new Set(paths.filter(Boolean))) {
    const hit = cache.get(`${bucket}:${p}`);
    if (hit && hit.expires > now) out[p] = hit.url;
    else missing.push(p);
  }
  if (missing.length) {
    const { data } = await supabase().storage.from(bucket).createSignedUrls(missing, TTL);
    for (const row of data ?? []) {
      if (row.signedUrl && row.path) {
        out[row.path] = row.signedUrl;
        cache.set(`${bucket}:${row.path}`, { url: row.signedUrl, expires: now + (TTL - 120) * 1000 });
      }
    }
  }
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

/** Envoie une image dans le dossier du membre et renvoie son chemin. */
export async function uploadImage(bucket: Bucket, userId: string, file: File): Promise<string> {
  const blob = await prepareImage(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase().storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** Supprime tous les fichiers d'un membre dans un espace (utilisé à la suppression du compte). */
export async function removeFolder(bucket: Bucket, userId: string): Promise<void> {
  const { data } = await supabase().storage.from(bucket).list(userId, { limit: 1000 });
  const paths = (data ?? []).map((f) => `${userId}/${f.name}`);
  if (paths.length) await supabase().storage.from(bucket).remove(paths);
}
