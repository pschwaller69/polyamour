'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, errorMessage } from '@/lib/api';
import { useAuth } from './AuthProvider';
import { Alert, Button, Field, inputClass, Modal } from './ui';

export function AccountData() {
  const { userId, signOut } = useAuth();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportData = async () => {
    setError(null);
    let data: unknown;
    try {
      data = await call('exportData');
    } catch (e) {
      return setError(errorMessage(e));
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `polyamour-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const remove = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await call('deleteAccount');
      await signOut();
      router.replace('/?compte=supprime');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={exportData}>
          Télécharger mes données
        </Button>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          Supprimer mon compte
        </Button>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Supprimer définitivement mon compte">
        <div className="space-y-4">
          <p className="text-sm text-ink-700">
            Ton profil, tes photos, tes matchs, tes messages, tes publications et tes commentaires seront supprimés immédiatement et
            définitivement. Seul un signalement grave encore ouvert (mineur, menace) est conservé jusqu’à son traitement. Cela vaut aussi retrait de ton consentement au traitement de tes données.
          </p>
          <Field label="Tape SUPPRIMER pour confirmer">
            <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} />
          </Field>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setConfirm(false)} className="flex-1">
              Annuler
            </Button>
            <Button variant="danger" disabled={typed.trim().toUpperCase() !== 'SUPPRIMER' || busy} onClick={remove} className="flex-1">
              {busy ? 'Suppression…' : 'Supprimer'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
