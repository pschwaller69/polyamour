'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { removeFolder } from '@/lib/photos';
import { errorMessage, supabase } from '@/lib/supabase';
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
    const { data, error } = await supabase().rpc('export_my_data');
    if (error) return setError(errorMessage(error));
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
      await Promise.all([removeFolder('photos', userId), removeFolder('verifications', userId), removeFolder('community', userId)]);
      const { error } = await supabase().rpc('delete_my_account');
      if (error) throw error;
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
            définitivement. Cela vaut aussi retrait de ton consentement au traitement de tes données.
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
