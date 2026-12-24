'use client';
import { useCallback, useEffect, useState } from 'react';
import { APPEALABLE, formatDate, NOTICE_LABELS } from '@/lib/labels';
import { call, errorMessage } from '@/lib/api';
import type { Notice } from '@/lib/types';
import { Alert, Badge, Button, EmptyState, inputClass } from './ui';

export function NoticesList({ userId }: { userId: string }) {
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [appealing, setAppealing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setNotices(await call<Notice[]>('myNotices').catch(() => []));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const appeal = async (id: string) => {
    setError(null);
    try {
      await call('appealNotice', { id, text });
    } catch (e) {
      return setError(errorMessage(e));
    }
    setAppealing(null);
    setText('');
    await load();
  };

  if (!notices) return null;
  if (!notices.length) return <EmptyState title="Aucun message de l’équipe">Les décisions de modération te concernant apparaîtront ici.</EmptyState>;

  return (
    <ul className="space-y-3">
      {notices.map((n) => (
        <li key={n.id} className="rounded-2xl border border-ink-100 bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone={['suspension', 'bannissement', 'refus'].includes(n.kind) ? 'red' : n.kind === 'validation' ? 'green' : 'plum'}>
              {NOTICE_LABELS[n.kind] ?? n.kind}
            </Badge>
            <span className="text-xs text-ink-400">{formatDate(n.created_at)}</span>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm text-ink-800">{n.message}</p>
          {n.appeal_status && (
            <div className="mt-3 rounded-xl bg-ink-50 p-3 text-sm">
              <p className="font-semibold text-ink-700">
                Ton recours :{' '}
                {n.appeal_status === 'pending' ? 'en cours d’examen' : n.appeal_status === 'accepted' ? 'accepté' : 'rejeté'}
              </p>
              <p className="mt-1 text-ink-600">{n.appeal}</p>
              {n.appeal_answer && <p className="mt-2 text-ink-800">Réponse : {n.appeal_answer}</p>}
            </div>
          )}
          {APPEALABLE.includes(n.kind) && !n.appeal_at && (
            <div className="mt-3">
              {appealing === n.id ? (
                <div className="space-y-2">
                  <textarea
                    className={inputClass}
                    rows={3}
                    maxLength={2000}
                    placeholder="Explique pourquoi tu contestes cette décision."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  {error && <Alert kind="error">{error}</Alert>}
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setAppealing(null)}>
                      Annuler
                    </Button>
                    <Button onClick={() => appeal(n.id)}>Envoyer mon recours</Button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setAppealing(n.id)} className="text-sm font-semibold text-plum-700 hover:underline">
                  Contester cette décision
                </button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
