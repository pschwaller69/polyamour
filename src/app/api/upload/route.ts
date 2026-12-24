import { NextResponse } from 'next/server';
import { AppError, fail, idOf, isActiveProfile, logModeration, notifyMember } from '@/server/core';
import { loadContext } from '@/server/actions';
import { ensureMigrated, exec, one, q, uuid } from '@/server/db';
import { removeFile, saveFile, type Bucket } from '@/server/files';
import { sameOrigin } from '@/server/http';
import { stripJpeg } from '@/server/jpeg';

export const dynamic = 'force-dynamic';

/**
 * Envoi d'une image (déjà redimensionnée en JPEG par le navigateur, sans métadonnées).
 * bucket = photos (photo de profil), verifications (selfie) ou community (image d'une publication).
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Origine refusée.' }, { status: 403 });
  try {
    await ensureMigrated();
    const ctx = await loadContext();
    if (!ctx) fail('Connexion requise.', 401);
    const p = ctx!.profile;
    if (!p) fail('Crée d’abord ton profil.');
    if (['banned', 'refused'].includes(p!.status)) fail('Ton compte ne permet plus d’envoyer de photos.', 403);
    const form = await req.formData();
    const bucket = form.get('bucket') as Bucket;
    const file = form.get('file');
    if (!(file instanceof Blob)) fail('Fichier manquant.');
    if ((file as Blob).size > 5 * 1024 * 1024) fail('Image trop lourde (5 Mo maximum).');
    const data = stripJpeg(Buffer.from(await (file as Blob).arrayBuffer())) ?? fail('Format d’image invalide.');

    if (bucket === 'photos') {
      const n = await one<{ n: number }>("SELECT COUNT(*) AS n FROM photos WHERE user_id = ? AND status <> 'rejected'", [ctx!.userId]);
      if (Number(n?.n) >= 6) fail('6 photos maximum.');
      const path = await saveFile('photos', ctx!.userId, data);
      const id = uuid();
      const pos = await one<{ m: number | null }>('SELECT MAX(position) AS m FROM photos WHERE user_id = ?', [ctx!.userId]);
      await q('INSERT INTO photos (id, user_id, path, position) VALUES (?, ?, ?, ?)', [id, ctx!.userId, path, Number(pos?.m ?? -1) + 1]);
      const rejected = await scan(ctx!.userId, id, path, data);
      return NextResponse.json({ data: { ...(await one('SELECT * FROM photos WHERE id = ?', [id])), auto_rejected: rejected } });
    }
    if (bucket === 'verifications') {
      const reqId = idOf(form.get('request'));
      const r = await one<{ path: string | null }>(
        "SELECT path FROM verification_requests WHERE id = ? AND user_id = ? AND status IN ('awaiting_photo', 'pending')",
        [reqId, ctx!.userId],
      );
      if (!r) fail('Demande de vérification introuvable.');
      const path = await saveFile('verifications', ctx!.userId, data);
      await exec("UPDATE verification_requests SET path = ?, status = 'pending', submitted_at = UTC_TIMESTAMP(3) WHERE id = ?", [path, reqId]);
      await removeFile('verifications', r!.path);
      return NextResponse.json({ data: { ok: true } });
    }
    if (bucket === 'community') {
      if (!isActiveProfile(p)) fail('Ton profil n’est pas actif pour le moment.', 403);
      const path = await saveFile('community', ctx!.userId, data);
      return NextResponse.json({ data: { path } });
    }
    fail('Destination inconnue.');
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('[polyamour] upload', e);
    return NextResponse.json({ error: 'Envoi impossible. Réessaie dans un instant.' }, { status: 500 });
  }
}

/**
 * Détection automatique de nudité (Sightengine, facultative). Une photo jugée explicite est refusée
 * et le profil est signalé pour relecture humaine. Sans clés configurées, la validation reste manuelle.
 */
async function scan(userId: string, photoId: string, path: string, data: Buffer): Promise<boolean> {
  const user = process.env.SIGHTENGINE_USER;
  const secret = process.env.SIGHTENGINE_SECRET;
  if (!user || !secret) return false;
  try {
    const fd = new FormData();
    fd.set('models', 'nudity-2.1');
    fd.set('api_user', user);
    fd.set('api_secret', secret);
    fd.set('media', new Blob([new Uint8Array(data)], { type: 'image/jpeg' }), 'photo.jpg');
    const res = await fetch('https://api.sightengine.com/1.0/check.json', { method: 'POST', body: fd, signal: AbortSignal.timeout(15000) });
    const json = (await res.json().catch(() => null)) as { status?: string; nudity?: Record<string, number> } | null;
    if (!json || json.status !== 'success' || !json.nudity) return false;
    const n = json.nudity;
    const explicit = Math.max(n.sexual_activity ?? 0, n.sexual_display ?? 0, n.erotica ?? 0);
    if (explicit <= 0.5 && (n.very_suggestive ?? 0) <= 0.8) return false;
    const reason = 'Photo refusée automatiquement : seules les photos habillées sont acceptées sur Polyamour.';
    await q("UPDATE photos SET status = 'rejected', rejection_reason = ?, reviewed_at = UTC_TIMESTAMP(3) WHERE id = ?", [reason, photoId]);
    await removeFile('photos', path);
    const prof = await one<{ review_flags: string }>('SELECT review_flags FROM profiles WHERE id = ?', [userId]);
    const flags = Array.from(new Set([...(JSON.parse(prof?.review_flags || '[]') as string[]), 'nudite_auto']));
    await q('UPDATE profiles SET review_flags = ?, auto_flagged_at = UTC_TIMESTAMP(3) WHERE id = ?', [JSON.stringify(flags), userId]);
    await notifyMember(userId, 'photo_refusee', reason);
    await logModeration(null, 'photo_refusee_auto', userId, 'photo', photoId, `score ${explicit.toFixed(2)}`);
    return true;
  } catch {
    return false;
  }
}
