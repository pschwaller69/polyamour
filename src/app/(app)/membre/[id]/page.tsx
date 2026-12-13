'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ReportDialog, type ReportTarget } from '@/components/ReportDialog';
import { Alert, Badge, Button, ButtonLink, Card, Chip, EmptyState, inputClass, Modal, PrivateImage, Spinner, VerifiedBadge } from '@/components/ui';
import { EXPERIENCES, GENDERS, label, LOOKING_FOR, ORIENTATIONS, PARTNER_LABELS, SITUATIONS, STYLES } from '@/lib/labels';
import { errorMessage, supabase } from '@/lib/supabase';
import type { MemberCard, Photo } from '@/lib/types';

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const router = useRouter();
  const [card, setCard] = useState<MemberCard | null | undefined>(undefined);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [partners, setPartners] = useState<{ partner_id: string; display_name: string; label: string }[]>([]);
  const [distance, setDistance] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [hasLink, setHasLink] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState('partenaire');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = profile?.id;
  const isMe = id === me;

  const load = useCallback(async () => {
    if (!me) return;
    const sb = supabase();
    const [a, b, c, d, e, f, g] = await Promise.all([
      sb.from('member_cards').select('*').eq('id', id).maybeSingle(),
      sb.from('photos').select('*').eq('user_id', id).eq('status', 'approved').order('position').order('created_at'),
      sb.rpc('member_partners', { p_user: id }),
      sb.rpc('distance_to', { p_user: id }),
      sb.from('likes').select('liked_id').eq('liker_id', me).eq('liked_id', id).maybeSingle(),
      sb.from('matches').select('id').eq('user_a', [me, id].sort()[0]).eq('user_b', [me, id].sort()[1]).maybeSingle(),
      sb.from('partner_links').select('id').or(`and(requester_id.eq.${me},partner_id.eq.${id}),and(requester_id.eq.${id},partner_id.eq.${me})`).maybeSingle(),
    ]);
    setCard((a.data as MemberCard) ?? null);
    setPhotos((b.data as Photo[]) ?? []);
    setPartners((c.data as typeof partners) ?? []);
    setDistance(typeof d.data === 'number' ? d.data : null);
    setLiked(!!e.data);
    setMatchId((f.data as { id: string } | null)?.id ?? null);
    setHasLink(!!g.data);
  }, [id, me]);

  useEffect(() => {
    void load();
  }, [load]);

  const like = async () => {
    setError(null);
    const { error } = await supabase().from('likes').insert({ liker_id: me, liked_id: id });
    if (error) return setError(errorMessage(error));
    await load();
  };

  const unlike = async () => {
    await supabase().from('likes').delete().eq('liker_id', me!).eq('liked_id', id);
    await load();
  };

  const block = async () => {
    const { error } = await supabase().from('blocks').insert({ blocker_id: me, blocked_id: id });
    if (error) return setError(errorMessage(error));
    router.replace('/decouvrir');
  };

  const proposeLink = async () => {
    setError(null);
    const { error } = await supabase().from('partner_links').insert({ requester_id: me, partner_id: id, label: linkLabel });
    setLinkOpen(false);
    if (error) return setError(errorMessage(error));
    setMessage(`Demande envoyée : le lien apparaîtra sur vos profils quand ${card?.display_name} l’aura acceptée.`);
    await load();
  };

  if (card === undefined) return <Spinner />;
  if (card === null) return <EmptyState title="Profil indisponible">Ce profil n’existe plus ou n’est pas accessible.</EmptyState>;

  return (
    <div className="space-y-4">
      <button onClick={() => router.back()} className="text-sm font-semibold text-plum-700">
        ← Retour
      </button>
      {isMe && <Alert kind="info">Voici ton profil tel que les autres membres le voient.</Alert>}
      {message && <Alert kind="success">{message}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}

      <div className="overflow-hidden rounded-3xl border border-ink-100 bg-white">
        <div className="relative">
          <PrivateImage path={photos[photoIdx]?.path ?? card.photo_path} alt={`Photo de ${card.display_name}`} className="aspect-[4/5] w-full sm:aspect-[16/10]" />
          {photos.length > 1 && (
            <div className="absolute inset-x-0 top-2 flex justify-center gap-1.5">
              {photos.map((p, i) => (
                <button key={p.id} onClick={() => setPhotoIdx(i)} aria-label={`Photo ${i + 1}`} className={`h-1.5 w-8 rounded-full ${i === photoIdx ? 'bg-white' : 'bg-white/50'}`} />
              ))}
            </div>
          )}
          {photos.length > 1 && (
            <>
              <button className="absolute inset-y-0 left-0 w-1/3" aria-label="Photo précédente" onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)} />
              <button className="absolute inset-y-0 right-0 w-1/3" aria-label="Photo suivante" onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)} />
            </>
          )}
        </div>
        <div className="space-y-5 p-5">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-ink-900">
              {card.display_name}, {card.age}
              {card.verified && <VerifiedBadge />}
              {card.is_team && <Badge>Équipe</Badge>}
            </h1>
            <p className="text-sm text-ink-500">
              {card.city}
              {distance !== null && !isMe ? ` · à ${distance <= 5 ? 'moins de 5' : `environ ${distance}`} km` : ''}
              {card.pronouns ? ` · ${card.pronouns}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Chip>{label(GENDERS, card.gender)}</Chip>
            {card.orientation && <Chip>{label(ORIENTATIONS, card.orientation)}</Chip>}
            <Chip>
              {label(SITUATIONS, card.relationship_status)}
              {card.relationship_status === 'en_relation' && card.partners_count ? ` (${card.partners_count})` : ''}
            </Chip>
            <Chip>{label(EXPERIENCES, card.experience)}</Chip>
          </div>

          <section>
            <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-ink-400">Présentation</h2>
            <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-800">{card.bio}</p>
          </section>

          <section>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-400">Cherche</h2>
            <div className="flex flex-wrap gap-1.5">
              {card.looking_for.map((l) => (
                <Chip key={l}>{label(LOOKING_FOR, l)}</Chip>
              ))}
            </div>
          </section>

          {card.relationship_style.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-400">Façon de vivre ses relations</h2>
              <div className="flex flex-wrap gap-1.5">
                {card.relationship_style.map((s) => (
                  <Chip key={s}>{label(STYLES, s)}</Chip>
                ))}
              </div>
            </section>
          )}

          {card.boundaries && (
            <section>
              <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-ink-400">Limites et besoins</h2>
              <p className="whitespace-pre-line text-[15px] text-ink-800">{card.boundaries}</p>
            </section>
          )}

          {partners.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-400">En relation avec</h2>
              <ul className="flex flex-wrap gap-2">
                {partners.map((p) => (
                  <li key={p.partner_id}>
                    <Link href={`/membre/${p.partner_id}`} className="inline-flex items-center gap-1 rounded-full bg-plum-50 px-3 py-1.5 text-sm font-semibold text-plum-800 hover:bg-plum-100">
                      {p.display_name}
                      <span className="font-normal text-plum-600">· {label(PARTNER_LABELS, p.label)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {!isMe && (
        <Card className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {matchId ? (
              <ButtonLink href={`/messages/${matchId}`} className="flex-1">
                Envoyer un message
              </ButtonLink>
            ) : profile?.match_enabled && card.match_enabled ? (
              liked ? (
                <Button variant="secondary" onClick={unlike} className="flex-1">
                  ♥ Tu as montré ton intérêt · Retirer
                </Button>
              ) : (
                <Button onClick={like} className="flex-1">
                  ♥ Ça me plaît
                </Button>
              )
            ) : null}
            {!hasLink && (
              <Button variant="secondary" onClick={() => setLinkOpen(true)}>
                Nous sommes partenaires
              </Button>
            )}
          </div>
          <div className="flex gap-4 text-sm">
            <button onClick={() => setReport({ type: 'profile', id: card.id, userId: card.id })} className="font-semibold text-ink-500 hover:text-red-700">
              Signaler
            </button>
            <button onClick={block} className="font-semibold text-ink-500 hover:text-red-700">
              Bloquer
            </button>
          </div>
        </Card>
      )}

      <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title={`Lier ton profil à celui de ${card.display_name}`}>
        <div className="space-y-4">
          <p className="text-sm text-ink-600">
            Le lien s’affichera sur vos deux profils une fois accepté par {card.display_name}. Chacun·e peut le retirer à tout moment.
          </p>
          <select className={inputClass} value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)}>
            {Object.entries(PARTNER_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <Button onClick={proposeLink} className="w-full">
            Envoyer la demande
          </Button>
        </div>
      </Modal>

      <ReportDialog target={report} onClose={() => setReport(null)} onBlocked={() => router.replace('/decouvrir')} />
    </div>
  );
}
