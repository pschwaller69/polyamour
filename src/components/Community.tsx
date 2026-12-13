'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadImage } from '@/lib/photos';
import { timeAgo } from '@/lib/labels';
import { errorMessage, supabase } from '@/lib/supabase';
import type { FeedPost, Group, PostComment } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { ReportDialog, type ReportTarget } from './ReportDialog';
import { Alert, Avatar, Badge, Button, EmptyState, inputClass, PrivateImage, Spinner, VerifiedBadge } from './ui';

export function Composer({ groups, defaultGroup, onPosted }: { groups: Group[]; defaultGroup?: string | null; onPosted: () => void }) {
  const { profile } = useAuth();
  const [body, setBody] = useState('');
  const [groupId, setGroupId] = useState<string>(defaultGroup ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const submit = async () => {
    if (!profile || !body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const image_path = file ? await uploadImage('community', profile.id, file) : null;
      const { error } = await supabase()
        .from('posts')
        .insert({ author_id: profile.id, body: body.trim(), group_id: groupId || null, image_path });
      if (error) throw error;
      setBody('');
      setFile(null);
      onPosted();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-ink-100 bg-white p-4">
      <textarea
        className={`${inputClass} border-0 px-0 focus:ring-0`}
        rows={3}
        maxLength={5000}
        placeholder="Partage une question, une expérience, une ressource…"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {file && (
        <p className="text-xs text-ink-500">
          Image jointe : {file.name}{' '}
          <button onClick={() => setFile(null)} className="font-semibold text-red-700">
            Retirer
          </button>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {defaultGroup === undefined && (
          <select className="rounded-full border border-ink-200 bg-white px-3 py-2 text-sm" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">Fil général</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        )}
        <button onClick={() => input.current?.click()} className="rounded-full border border-ink-200 px-3 py-2 text-sm text-ink-700 hover:bg-ink-50">
          Image
        </button>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <Button onClick={submit} disabled={busy || !body.trim()} className="ml-auto">
          {busy ? 'Publication…' : 'Publier'}
        </Button>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
    </div>
  );
}

function Author({ id, name, photo, verified, team, date }: { id: string; name: string; photo: string | null; verified: boolean; team: boolean; date: string }) {
  return (
    <Link href={`/membre/${id}`} className="flex items-center gap-2.5">
      <Avatar path={photo} name={name} size={36} />
      <span>
        <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-900">
          {name}
          {verified && <VerifiedBadge />}
          {team && <Badge>Équipe</Badge>}
        </span>
        <span className="block text-xs text-ink-400">{timeAgo(date)}</span>
      </span>
    </Link>
  );
}

function PostCard({ post, onChanged }: { post: FeedPost; onChanged: () => void }) {
  const { profile } = useAuth();
  const [reacted, setReacted] = useState(post.my_reaction);
  const [count, setCount] = useState(post.reactions);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [text, setText] = useState('');
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mine = post.author_id === profile?.id;

  const loadComments = useCallback(async () => {
    const { data } = await supabase().rpc('post_comments', { p_post: post.id });
    setComments((data as PostComment[]) ?? []);
  }, [post.id]);

  const toggleReaction = async () => {
    if (!profile) return;
    const sb = supabase();
    if (reacted) {
      setReacted(false);
      setCount((c) => c - 1);
      await sb.from('post_reactions').delete().eq('post_id', post.id).eq('user_id', profile.id);
    } else {
      setReacted(true);
      setCount((c) => c + 1);
      await sb.from('post_reactions').insert({ post_id: post.id, user_id: profile.id });
    }
  };

  const comment = async () => {
    if (!profile || !text.trim()) return;
    setError(null);
    const { error } = await supabase().from('comments').insert({ post_id: post.id, author_id: profile.id, body: text.trim() });
    if (error) return setError(errorMessage(error));
    setText('');
    await loadComments();
  };

  const remove = async () => {
    if (post.image_path) await supabase().storage.from('community').remove([post.image_path]);
    await supabase().from('posts').delete().eq('id', post.id);
    onChanged();
  };

  const removeComment = async (id: string) => {
    await supabase().from('comments').delete().eq('id', id);
    await loadComments();
  };

  return (
    <article className="space-y-3 rounded-2xl border border-ink-100 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <Author id={post.author_id} name={post.author_name} photo={post.author_photo} verified={post.author_verified} team={post.author_team} date={post.created_at} />
        {post.group_slug && (
          <Link href={`/communaute/${post.group_slug}`} className="shrink-0 rounded-full bg-plum-50 px-2.5 py-1 text-xs font-semibold text-plum-800">
            {post.group_name}
          </Link>
        )}
      </div>
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-800">{post.body}</p>
      {post.image_path && <PrivateImage bucket="community" path={post.image_path} alt="Image de la publication" className="max-h-[480px] w-full rounded-xl" />}
      <div className="flex items-center gap-4 text-sm">
        <button onClick={toggleReaction} className={`font-semibold ${reacted ? 'text-rose-600' : 'text-ink-500 hover:text-rose-600'}`} aria-pressed={reacted}>
          ♥ {count > 0 ? count : ''}
        </button>
        <button
          onClick={() => {
            setOpen((o) => !o);
            if (!comments) void loadComments();
          }}
          className="font-semibold text-ink-500 hover:text-plum-700"
        >
          {post.comments > 0 ? `${post.comments} commentaire${post.comments > 1 ? 's' : ''}` : 'Commenter'}
        </button>
        <span className="ml-auto flex gap-3">
          {mine ? (
            <button onClick={remove} className="text-xs text-ink-400 hover:text-red-700">
              Supprimer
            </button>
          ) : (
            <button onClick={() => setReport({ type: 'post', id: post.id, userId: post.author_id })} className="text-xs text-ink-400 hover:text-red-700">
              Signaler
            </button>
          )}
        </span>
      </div>

      {open && (
        <div className="space-y-3 border-t border-ink-100 pt-3">
          {comments === null ? (
            <Spinner />
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex gap-2.5">
                <Avatar path={c.author_photo} name={c.author_name} size={30} />
                <div className="min-w-0 flex-1 rounded-2xl bg-ink-50 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Link href={`/membre/${c.author_id}`} className="text-sm font-semibold text-ink-900">
                      {c.author_name}
                    </Link>
                    <span className="text-xs text-ink-400">{timeAgo(c.created_at)}</span>
                    {c.author_id === profile?.id ? (
                      <button onClick={() => removeComment(c.id)} className="ml-auto text-xs text-ink-400 hover:text-red-700">
                        Supprimer
                      </button>
                    ) : (
                      <button onClick={() => setReport({ type: 'comment', id: c.id, userId: c.author_id })} className="ml-auto text-xs text-ink-400 hover:text-red-700">
                        Signaler
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-sm text-ink-800">{c.body}</p>
                </div>
              </div>
            ))
          )}
          <div className="flex gap-2">
            <input
              className={inputClass}
              maxLength={2000}
              placeholder="Écrire un commentaire bienveillant…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && comment()}
            />
            <Button onClick={comment} disabled={!text.trim()}>
              Envoyer
            </Button>
          </div>
          {error && <Alert kind="error">{error}</Alert>}
        </div>
      )}
      <ReportDialog target={report} onClose={() => setReport(null)} onBlocked={onChanged} />
    </article>
  );
}

export function Feed({ groupId, groups, showComposer = true }: { groupId?: string | null; groups: Group[]; showComposer?: boolean }) {
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [more, setMore] = useState(true);

  const load = useCallback(async (before?: string) => {
    const { data } = await supabase().rpc('feed', { p_group: groupId ?? null, p_before: before ?? null, p_limit: 20 });
    const list = (data as FeedPost[]) ?? [];
    setMore(list.length === 20);
    setPosts((p) => (before && p ? [...p, ...list] : list));
  }, [groupId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      {showComposer && <Composer groups={groups} defaultGroup={groupId === undefined ? undefined : groupId} onPosted={() => load()} />}
      {posts === null ? (
        <Spinner />
      ) : posts.length === 0 ? (
        <EmptyState title="Rien ici pour l’instant">Lance la discussion : pose une question ou partage une ressource.</EmptyState>
      ) : (
        <>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onChanged={() => load()} />
          ))}
          {more && (
            <Button variant="secondary" onClick={() => load(posts[posts.length - 1]?.created_at)} className="w-full">
              Voir plus
            </Button>
          )}
        </>
      )}
    </div>
  );
}
