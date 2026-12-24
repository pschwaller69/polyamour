'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadImage } from '@/lib/photos';
import { call, errorMessage } from '@/lib/api';
import type { Photo } from '@/lib/types';
import { Alert, Badge, Button, PrivateImage } from './ui';

export function PhotoManager({ userId, onChange }: { userId: string; onChange?: (photos: Photo[]) => void }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const list = await call<Photo[]>('myPhotos').catch(() => [] as Photo[]);
    setPhotos(list);
    onChange?.(list);
  }, [userId, onChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = photos.filter((p) => p.status !== 'rejected');

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files).slice(0, 6 - active.length)) {
        const photo = await uploadImage<Photo & { auto_rejected?: boolean }>('photos', file);
        if (photo.auto_rejected) setError('Une photo a été refusée automatiquement : seules les photos habillées sont acceptées.');
      }
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async (p: Photo) => {
    setBusy(true);
    await call('deletePhoto', { id: p.id }).catch((e) => setError(errorMessage(e)));
    await load();
    setBusy(false);
  };

  const makeFirst = async (p: Photo) => {
    setBusy(true);
    const ordered = [p, ...photos.filter((x) => x.id !== p.id)];
    await call('reorderPhotos', { ids: ordered.map((x) => x.id) }).catch((e) => setError(errorMessage(e)));
    await load();
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <ul className="space-y-1 text-sm text-ink-600">
        <li>• 1 à 6 photos, dont au moins une où ton visage est bien visible.</li>
        <li>• Photos habillées uniquement : aucun contenu suggestif ou explicite.</li>
        <li>• Chaque photo est validée par l’équipe avant d’être visible. Les données de localisation des photos sont supprimées.</li>
      </ul>
      <div className="grid grid-cols-3 gap-3">
        {photos.map((p, i) => (
          <div key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-ink-100">
            <PrivateImage path={p.path} alt={`Photo ${i + 1}`} className="h-full w-full" />
            <div className="absolute left-2 top-2">
              {p.status === 'approved' && <Badge tone="green">Validée</Badge>}
              {p.status === 'pending' && <Badge tone="amber">En attente</Badge>}
              {p.status === 'rejected' && <Badge tone="red">Refusée</Badge>}
            </div>
            <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/60 p-2">
              {i > 0 && p.status !== 'rejected' ? (
                <button onClick={() => makeFirst(p)} disabled={busy} className="rounded-full bg-surface/90 px-2 py-1 text-[11px] font-semibold text-ink-800">
                  En premier
                </button>
              ) : (
                <span />
              )}
              <button onClick={() => remove(p)} disabled={busy} className="rounded-full bg-surface/90 px-2 py-1 text-[11px] font-semibold text-red-700">
                Supprimer
              </button>
            </div>
            {p.status === 'rejected' && p.rejection_reason && (
              <p className="absolute inset-x-2 top-9 rounded-lg bg-surface/90 p-1.5 text-[11px] text-red-800">{p.rejection_reason}</p>
            )}
          </div>
        ))}
        {active.length < 6 && (
          <button
            onClick={() => input.current?.click()}
            disabled={busy}
            className="flex aspect-[3/4] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-plum-200 text-plum-700 hover:bg-plum-50"
          >
            <span className="text-3xl leading-none">+</span>
            <span className="mt-1 text-xs font-semibold">{busy ? 'Envoi…' : 'Ajouter'}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      {error && <Alert kind="error">{error}</Alert>}
    </div>
  );
}

export function VerificationPanel({ userId }: { userId: string }) {
  const [req, setReq] = useState<{ id: string; gesture: string; status: string } | null>(null);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [r, me] = await Promise.all([
      call<typeof req>('myVerification').catch(() => null),
      call<{ profile: { verified: boolean } | null }>('me').catch(() => null),
    ]);
    setReq(r);
    setVerified(Boolean(me?.profile?.verified));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      setReq(await call<typeof req>('requestVerification'));
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  };

  const send = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !req) return;
    setBusy(true);
    setError(null);
    try {
      await uploadImage('verifications', file, { request: req.id });
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (verified) return <Alert kind="success">Ton profil est vérifié. Le badge « Vérifié » apparaît à côté de ton pseudo.</Alert>;

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-600">
        Prends un selfie en reproduisant un geste. Un·e modérateur·rice le compare à tes photos, puis le supprime : il n’est jamais publié.
        Les profils vérifiés inspirent davantage confiance.
      </p>
      {req?.status === 'pending' ? (
        <Alert kind="info">Ton selfie est en cours d’examen par l’équipe.</Alert>
      ) : req && req.status === 'awaiting_photo' ? (
        <div className="space-y-3 rounded-2xl bg-plum-50 p-4">
          <p className="text-sm text-ink-800">
            Geste demandé : <strong>{req.gesture}</strong>
          </p>
          <Button onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'Envoi…' : 'Prendre ou choisir le selfie'}
          </Button>
          <input ref={input} type="file" accept="image/*" capture="user" hidden onChange={(e) => send(e.target.files)} />
        </div>
      ) : (
        <>
          {req?.status === 'rejected' && <Alert kind="warning">Ta dernière vérification n’a pas été validée. Tu peux recommencer.</Alert>}
          <Button variant="secondary" onClick={start} disabled={busy}>
            Vérifier mon profil
          </Button>
        </>
      )}
      {error && <Alert kind="error">{error}</Alert>}
    </div>
  );
}
