'use client';
import { useState } from 'react';
import { REPORT_REASONS } from '@/lib/labels';
import { errorMessage, supabase } from '@/lib/supabase';
import { Alert, Button, Field, inputClass, Modal } from './ui';

export type ReportTarget = { type: 'profile' | 'photo' | 'message' | 'post' | 'comment'; id: string; userId?: string };

export function ReportDialog({
  target,
  onClose,
  offerBlock = true,
  onBlocked,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  offerBlock?: boolean;
  onBlocked?: () => void;
}) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason('');
    setDetails('');
    setBlock(false);
    setDone(false);
    setError(null);
    onClose();
  };

  const submit = async () => {
    if (!target || !reason) return;
    setBusy(true);
    setError(null);
    try {
      const sb = supabase();
      const { error: e1 } = await sb.rpc('create_report', {
        p_target_type: target.type,
        p_target_id: target.id,
        p_reason: reason,
        p_details: details,
      });
      if (e1) throw e1;
      if (block && target.userId) {
        const { data: u } = await sb.auth.getUser();
        const { error: e2 } = await sb.from('blocks').insert({ blocker_id: u.user?.id, blocked_id: target.userId });
        if (e2 && !e2.message.includes('duplicate')) throw e2;
        onBlocked?.();
      }
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!target} onClose={close} title="Signaler">
      {done ? (
        <div className="space-y-4">
          <Alert kind="success">
            Merci. L’équipe de modération examine chaque signalement : sous 24 h pour les cas graves, 72 h pour les autres. La personne
            signalée ne sait pas qui l’a signalée.
          </Alert>
          {(reason === 'menace' || reason === 'mineur') && (
            <Alert kind="warning">
              En cas de danger immédiat, appelle le 17 (police) ou le 112. Les contenus illicites peuvent aussi être signalés sur{' '}
              <a className="underline" href="https://www.internet-signalement.gouv.fr" target="_blank" rel="noreferrer">
                Pharos
              </a>
              .
            </Alert>
          )}
          <Button onClick={close} className="w-full">
            Fermer
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Motif">
            <select className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Choisis un motif…</option>
              {Object.entries(REPORT_REASONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Précisions (facultatif)" hint={target?.type === 'profile' ? 'Les 30 derniers messages de votre conversation seront joints au signalement, s’il y en a.' : undefined}>
            <textarea className={inputClass} rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </Field>
          {offerBlock && target?.userId && (
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} className="h-4 w-4 accent-plum-700" />
              Bloquer aussi cette personne
            </label>
          )}
          {error && <Alert kind="error">{error}</Alert>}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={close} className="flex-1">
              Annuler
            </Button>
            <Button onClick={submit} disabled={!reason || busy} className="flex-1">
              {busy ? 'Envoi…' : 'Envoyer'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
