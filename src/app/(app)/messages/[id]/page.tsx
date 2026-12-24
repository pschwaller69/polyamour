'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ReportDialog, type ReportTarget } from '@/components/ReportDialog';
import { Alert, Avatar, Button, EmptyState, Modal, Spinner } from '@/components/ui';
import { call, errorMessage } from '@/lib/api';
import type { MemberCard, Message } from '@/lib/types';

export default function Conversation() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const router = useRouter();
  const me = profile?.id;
  const [other, setOther] = useState<MemberCard | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const lastAt = useRef<string | null>(null);

  const markRead = useCallback(async () => {
    await call('markRead', { id }).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!me) return;
    let alive = true;
    lastAt.current = null;
    type Conv = { other: MemberCard | null; messages: Message[]; read_up_to: string | null };
    const load = async (first = false) => {
      if (!first && document.visibilityState === 'hidden') return;
      let c: Conv;
      try {
        c = await call<Conv>('conversation', { id, after: lastAt.current });
      } catch (e) {
        if (alive && (e as { status?: number }).status === 404) setOther(null);
        return;
      }
      if (!alive) return;
      setOther(c.other);
      if (c.messages.length) lastAt.current = c.messages[c.messages.length - 1].created_at;
      setMessages((list) => {
        const known = new Set(list.map((x) => x.id));
        const merged = [...list, ...c.messages.filter((x) => !known.has(x.id))];
        const readUpTo = c.read_up_to ? new Date(c.read_up_to).getTime() : 0;
        return merged.map((x) => (x.sender_id === me && !x.read_at && new Date(x.created_at).getTime() <= readUpTo ? { ...x, read_at: c.read_up_to } : x));
      });
      if (c.messages.some((x) => x.sender_id !== me)) void markRead();
    };
    void load(true);
    // Messages actualisés toutes les 3 secondes tant que la conversation est ouverte
    const t = setInterval(load, 3000);
    const onVisible = () => void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [id, me, markRead]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !me) return;
    setBusy(true);
    setError(null);
    try {
      const msg = await call<Message>('sendMessage', { id, body });
      setText('');
      lastAt.current = msg.created_at;
      setMessages((list) => (list.some((x) => x.id === msg.id) ? list : [...list, msg]));
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };

  const unmatch = async () => {
    await call('unmatch', { id }).catch(() => {});
    router.replace('/messages');
  };

  const block = async () => {
    if (!other) return;
    await call('block', { id: other.id }).catch(() => {});
    router.replace('/messages');
  };

  if (other === undefined) return <Spinner />;
  if (other === null)
    return (
      <EmptyState title="Conversation indisponible">
        Ce match n’existe plus.{' '}
        <Link href="/messages" className="font-semibold text-plum-700 underline">
          Retour aux messages
        </Link>
      </EmptyState>
    );

  return (
    <div className="-my-6 flex h-[calc(100dvh-8.5rem)] flex-col md:h-[calc(100dvh-1rem)]">
      <div className="flex items-center gap-3 border-b border-ink-100 py-3">
        <Link href="/messages" className="text-plum-700" aria-label="Retour">
          ←
        </Link>
        <Link href={`/membre/${other.id}`} className="flex items-center gap-3">
          <Avatar path={other.photo_path} name={other.display_name} size={40} />
          <span className="font-semibold text-ink-900">{other.display_name}</span>
        </Link>
        <button onClick={() => setMenu(true)} className="ml-auto rounded-full px-3 py-1 text-xl text-ink-500 hover:bg-ink-100" aria-label="Options">
          ⋯
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto py-4">
        <p className="mx-auto max-w-sm rounded-xl bg-plum-50 px-4 py-2 text-center text-xs text-plum-800">
          Rappel de la charte : honnêteté, consentement explicite avant tout échange intime, respect des refus.
        </p>
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={`group flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-[15px] ${mine ? 'rounded-br-md bg-plum-700 text-white' : 'rounded-bl-md bg-surface text-ink-900 shadow-sm'}`}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? 'text-plum-200' : 'text-ink-400'}`}>
                  {new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  {mine && m.read_at ? ' · Lu' : ''}
                </p>
              </div>
              {!mine && (
                <button
                  onClick={() => setReport({ type: 'message', id: m.id, userId: m.sender_id })}
                  className="ml-1 self-center text-[11px] text-ink-300 opacity-0 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                >
                  Signaler
                </button>
              )}
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-ink-100 py-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(e);
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder="Écris ton message…"
          className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-ink-200 bg-surface px-4 py-2.5 text-[15px] focus:border-plum-500 focus:outline-none"
        />
        <Button type="submit" disabled={busy || !text.trim()}>
          Envoyer
        </Button>
      </form>

      <Modal open={menu} onClose={() => setMenu(false)} title="Options">
        <div className="space-y-2">
          <Link href={`/membre/${other.id}`} className="block rounded-xl px-4 py-3 font-semibold text-ink-800 hover:bg-ink-50">
            Voir le profil
          </Link>
          <button
            onClick={() => {
              setMenu(false);
              setReport({ type: 'profile', id: other.id, userId: other.id });
            }}
            className="block w-full rounded-xl px-4 py-3 text-left font-semibold text-ink-800 hover:bg-ink-50"
          >
            Signaler
          </button>
          <button onClick={unmatch} className="block w-full rounded-xl px-4 py-3 text-left font-semibold text-ink-800 hover:bg-ink-50">
            Annuler le match (supprime la conversation)
          </button>
          <button onClick={block} className="block w-full rounded-xl px-4 py-3 text-left font-semibold text-red-700 hover:bg-red-50">
            Bloquer {other.display_name}
          </button>
        </div>
      </Modal>
      <ReportDialog target={report} onClose={() => setReport(null)} onBlocked={() => router.replace('/messages')} />
    </div>
  );
}
