import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fail } from './core';

export type Bucket = 'photos' | 'verifications' | 'community';
export const BUCKETS: Bucket[] = ['photos', 'verifications', 'community'];

/** Dossier des fichiers envoyés : en dehors du dossier de l'application pour survivre aux déploiements. */
export function uploadRoot(): string {
  return process.env.UPLOAD_DIR ?? path.join(homedir(), 'polyamour-data', 'uploads');
}

const PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

export function checkPath(p: unknown): string {
  if (typeof p !== 'string' || !PATH_RE.test(p)) fail('Fichier invalide.');
  return p as string;
}

function full(bucket: Bucket, p: string) {
  return path.join(/*turbopackIgnore: true*/ uploadRoot(), bucket, checkPath(p));
}

const isJpeg = (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export async function saveFile(bucket: Bucket, userId: string, data: Buffer): Promise<string> {
  if (data.length > 5 * 1024 * 1024) fail('Image trop lourde (5 Mo maximum).');
  if (!isJpeg(data)) fail('Format d’image invalide.');
  const p = `${userId}/${crypto.randomUUID()}.jpg`;
  const f = full(bucket, p);
  await mkdir(path.dirname(f), { recursive: true });
  await writeFile(f, data, { mode: 0o600 });
  return p;
}

export async function readStored(bucket: Bucket, p: string): Promise<Buffer | null> {
  try {
    return await readFile(full(bucket, p));
  } catch {
    return null;
  }
}

export async function removeFile(bucket: Bucket, p: string | null | undefined): Promise<void> {
  if (!p) return;
  await rm(full(bucket, p), { force: true });
}

export async function removeUserFiles(userId: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/.test(userId)) return;
  await Promise.all(BUCKETS.map((b) => rm(path.join(/*turbopackIgnore: true*/ uploadRoot(), b, userId), { recursive: true, force: true })));
}
