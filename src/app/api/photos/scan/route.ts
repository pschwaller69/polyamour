import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/server/admin';

/**
 * Détection automatique de nudité (Sightengine) sur une photo de profil qui vient d'être envoyée.
 * Une photo jugée explicite est refusée et le profil est envoyé en relecture humaine.
 * Sans clés Sightengine configurées, la route ne fait rien : la validation reste manuelle.
 */
export async function POST(req: Request) {
  const sb = adminClient();
  const user = process.env.SIGHTENGINE_USER;
  const secret = process.env.SIGHTENGINE_SECRET;
  if (!sb || !user || !secret) return NextResponse.json({ skipped: true });

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { data: auth } = await sb.auth.getUser(token);
  if (!auth.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { photoId } = (await req.json().catch(() => ({}))) as { photoId?: string };
  if (!photoId) return NextResponse.json({ error: 'photoId manquant' }, { status: 400 });

  const { data: photo } = await sb.from('photos').select('id, user_id, path, status').eq('id', photoId).maybeSingle();
  if (!photo || photo.user_id !== auth.user.id) return NextResponse.json({ error: 'introuvable' }, { status: 404 });

  const { data: signed } = await sb.storage.from('photos').createSignedUrl(photo.path, 120);
  if (!signed?.signedUrl) return NextResponse.json({ error: 'fichier introuvable' }, { status: 404 });

  const params = new URLSearchParams({ models: 'nudity-2.1', api_user: user, api_secret: secret, url: signed.signedUrl });
  const res = await fetch(`https://api.sightengine.com/1.0/check.json?${params}`);
  const json = (await res.json().catch(() => null)) as { status?: string; nudity?: Record<string, number> } | null;
  if (!json || json.status !== 'success' || !json.nudity) return NextResponse.json({ checked: false });

  const n = json.nudity;
  const explicit = Math.max(n.sexual_activity ?? 0, n.sexual_display ?? 0, n.erotica ?? 0);
  const suggestive = n.very_suggestive ?? 0;

  if (explicit > 0.5 || suggestive > 0.8) {
    const reason = 'Photo refusée automatiquement : seules les photos habillées sont acceptées sur Polyamour.';
    await sb.from('photos').update({ status: 'rejected', rejection_reason: reason, reviewed_at: new Date().toISOString() }).eq('id', photo.id);
    await sb.storage.from('photos').remove([photo.path]);
    const { data: prof } = await sb.from('profiles').select('review_flags').eq('id', photo.user_id).maybeSingle();
    const flags = Array.from(new Set([...(prof?.review_flags ?? []), 'nudite_auto']));
    await sb.from('profiles').update({ review_flags: flags, auto_flagged_at: new Date().toISOString() }).eq('id', photo.user_id);
    await sb.from('member_notices').insert({ user_id: photo.user_id, kind: 'photo_refusee', message: reason });
    await sb.from('moderation_log').insert({ action: 'photo_refusee_auto', target_user_id: photo.user_id, target_type: 'photo', target_id: photo.id, note: `score ${explicit.toFixed(2)}` });
    return NextResponse.json({ rejected: true });
  }
  return NextResponse.json({ rejected: false });
}
