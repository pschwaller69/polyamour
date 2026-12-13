-- =====================================================================
-- Polyamour : vues et fonctions appelées par l'application (RPC)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Carte publique d'un membre : jamais la date de naissance ni les coordonnées
-- ---------------------------------------------------------------------
create or replace view public.member_cards with (security_barrier = true) as
select
  p.id,
  p.display_name,
  public.age_of(p.birthdate) as age,
  p.gender,
  p.orientation,
  p.pronouns,
  p.bio,
  p.boundaries,
  p.city,
  p.country,
  p.looking_for,
  p.relationship_status,
  p.partners_count,
  p.relationship_style,
  p.experience,
  p.verified,
  p.match_enabled,
  (p.role in ('moderator', 'admin')) as is_team,
  p.activated_at,
  (select ph.path from public.photos ph
    where ph.user_id = p.id and ph.status = 'approved'
    order by ph.position, ph.created_at limit 1) as photo_path
from public.profiles p
where public.is_active()
  and p.status = 'active'
  and not public.is_blocked_between(auth.uid(), p.id);

-- ---------------------------------------------------------------------
-- Découverte : filtres distance, âge, intention, situation, genre
-- ---------------------------------------------------------------------
create or replace function public.discover(
  p_max_km int default null,
  p_min_age int default null,
  p_max_age int default null,
  p_looking_for text[] default null,
  p_situation text default null,
  p_genders text[] default null,
  p_limit int default 30
)
returns table (
  id uuid, display_name text, age int, gender text, orientation text, pronouns text,
  city text, distance_km int, bio text, looking_for text[], relationship_status text,
  relationship_style text[], experience text, verified boolean, photo_path text
)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
  me public.profiles;
begin
  select * into me from public.profiles where profiles.id = auth.uid();
  if me.id is null or not public.is_active(me.id) then
    raise exception 'Ton profil n''est pas actif pour le moment.' using errcode = 'insufficient_privilege';
  end if;
  if not me.match_enabled then
    raise exception 'Active la partie rencontres dans ton profil pour découvrir des membres.' using errcode = 'insufficient_privilege';
  end if;

  return query
  select
    p.id, p.display_name, public.age_of(p.birthdate), p.gender, p.orientation, p.pronouns,
    p.city, public.fuzzy_km(d.km), p.bio, p.looking_for, p.relationship_status,
    p.relationship_style, p.experience, p.verified,
    (select ph.path from public.photos ph
      where ph.user_id = p.id and ph.status = 'approved'
      order by ph.position, ph.created_at limit 1)
  from public.profiles p
  cross join lateral (select public.km_between(me.lat, me.lng, p.lat, p.lng) as km) d
  where p.id <> me.id
    and p.status = 'active'
    and p.match_enabled
    and not p.hidden
    and d.km <= least(200, greatest(5, coalesce(p_max_km, me.pref_distance_km)))
    and public.age_of(p.birthdate) between coalesce(p_min_age, me.pref_min_age) and coalesce(p_max_age, me.pref_max_age)
    and (p_looking_for is null or cardinality(p_looking_for) = 0 or p.looking_for && p_looking_for)
    and (p_situation is null or p.relationship_status = p_situation)
    and (p_genders is null or cardinality(p_genders) = 0 or p.gender = any (p_genders))
    and exists (select 1 from public.photos ph where ph.user_id = p.id and ph.status = 'approved')
    and not exists (select 1 from public.blocks b
                    where (b.blocker_id = me.id and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = me.id))
    and not exists (select 1 from public.likes l where l.liker_id = me.id and l.liked_id = p.id)
    and not exists (select 1 from public.passes s where s.passer_id = me.id and s.passed_id = p.id and s.created_at > now() - interval '30 days')
    and not exists (select 1 from public.matches m where m.user_a = least(me.id, p.id) and m.user_b = greatest(me.id, p.id))
  order by d.km, p.last_seen_at desc
  limit least(coalesce(p_limit, 30), 50);
end;
$$;

-- Distance approximative jusqu'à un membre (arrondie à 5 km)
create or replace function public.distance_to(p_user uuid)
returns int
language sql stable security definer set search_path = public
as $$
  select public.fuzzy_km(public.km_between(me.lat, me.lng, o.lat, o.lng))
  from public.profiles me, public.profiles o
  where me.id = auth.uid() and o.id = p_user and public.is_active()
    and o.status = 'active' and not public.is_blocked_between(me.id, o.id);
$$;

-- ---------------------------------------------------------------------
-- Matchs et conversations
-- ---------------------------------------------------------------------
create or replace function public.list_matches()
returns table (
  match_id uuid, other_id uuid, display_name text, photo_path text, verified boolean,
  created_at timestamptz, last_message text, last_message_at timestamptz,
  last_sender_id uuid, unread int
)
language sql stable security definer set search_path = public
as $$
  select
    m.id,
    o.id,
    o.display_name,
    (select ph.path from public.photos ph where ph.user_id = o.id and ph.status = 'approved'
      order by ph.position, ph.created_at limit 1),
    o.verified,
    m.created_at,
    lm.body,
    lm.created_at,
    lm.sender_id,
    (select count(*)::int from public.messages x
      where x.match_id = m.id and x.sender_id <> auth.uid() and x.read_at is null)
  from public.matches m
  join public.profiles o on o.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select x.body, x.created_at, x.sender_id from public.messages x
    where x.match_id = m.id order by x.created_at desc limit 1
  ) lm on true
  where (m.user_a = auth.uid() or m.user_b = auth.uid())
    and public.is_active()
    and o.status = 'active'
  order by coalesce(m.last_message_at, m.created_at) desc;
$$;

create or replace function public.mark_match_read(p_match uuid)
returns void
language sql security definer set search_path = public
as $$
  update public.messages set read_at = now()
  where match_id = p_match and sender_id <> auth.uid() and read_at is null
    and public.is_match_participant(p_match);
$$;

create or replace function public.unmatch(p_match uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  m public.matches;
begin
  select * into m from public.matches where id = p_match and (user_a = auth.uid() or user_b = auth.uid());
  if m.id is null then
    raise exception 'Match introuvable.';
  end if;
  delete from public.likes where (liker_id = m.user_a and liked_id = m.user_b) or (liker_id = m.user_b and liked_id = m.user_a);
  delete from public.matches where id = m.id;
end;
$$;

create or replace function public.unread_count()
returns int
language sql stable security definer set search_path = public
as $$
  select count(*)::int from public.messages x
  join public.matches m on m.id = x.match_id
  where (m.user_a = auth.uid() or m.user_b = auth.uid())
    and x.sender_id <> auth.uid() and x.read_at is null;
$$;

-- ---------------------------------------------------------------------
-- Communauté
-- ---------------------------------------------------------------------
create or replace function public.feed(p_group uuid default null, p_before timestamptz default null, p_limit int default 20)
returns table (
  id uuid, author_id uuid, author_name text, author_photo text, author_verified boolean, author_team boolean,
  group_id uuid, group_name text, group_slug text, body text, image_path text,
  created_at timestamptz, edited_at timestamptz, reactions int, my_reaction boolean, comments int
)
language sql stable security definer set search_path = public
as $$
  select
    po.id, po.author_id, a.display_name,
    (select ph.path from public.photos ph where ph.user_id = a.id and ph.status = 'approved'
      order by ph.position, ph.created_at limit 1),
    a.verified, a.role in ('moderator', 'admin'),
    g.id, g.name, g.slug, po.body, po.image_path, po.created_at, po.edited_at,
    (select count(*)::int from public.post_reactions r where r.post_id = po.id),
    exists (select 1 from public.post_reactions r where r.post_id = po.id and r.user_id = auth.uid()),
    (select count(*)::int from public.comments c where c.post_id = po.id and not c.removed and not c.auto_hidden)
  from public.posts po
  join public.profiles a on a.id = po.author_id
  left join public.groups g on g.id = po.group_id
  where (public.is_active() or public.is_moderator())
    and not po.removed and not po.auto_hidden
    and a.status = 'active'
    and not public.is_blocked_between(auth.uid(), po.author_id)
    and (p_group is null or po.group_id = p_group)
    and (p_before is null or po.created_at < p_before)
  order by po.created_at desc
  limit least(coalesce(p_limit, 20), 50);
$$;

create or replace function public.post_comments(p_post uuid)
returns table (
  id uuid, author_id uuid, author_name text, author_photo text, author_verified boolean, author_team boolean,
  body text, created_at timestamptz
)
language sql stable security definer set search_path = public
as $$
  select c.id, c.author_id, a.display_name,
    (select ph.path from public.photos ph where ph.user_id = a.id and ph.status = 'approved'
      order by ph.position, ph.created_at limit 1),
    a.verified, a.role in ('moderator', 'admin'), c.body, c.created_at
  from public.comments c
  join public.profiles a on a.id = c.author_id
  where c.post_id = p_post
    and (public.is_active() or public.is_moderator())
    and not c.removed and not c.auto_hidden
    and a.status = 'active'
    and not public.is_blocked_between(auth.uid(), c.author_id)
  order by c.created_at;
$$;

-- ---------------------------------------------------------------------
-- Signalements
-- ---------------------------------------------------------------------
create or replace function public.create_report(p_target_type text, p_target_id uuid, p_reason text, p_details text default '')
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
  v_snapshot jsonb := '{}'::jsonb;
  v_severity smallint;
  v_id uuid;
  v_reporters int;
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Connexion requise.';
  end if;
  if (select count(*) from public.reports where reporter_id = me and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'Trop de signalements en 24 h. Écris-nous si la situation est urgente.';
  end if;

  if p_target_type = 'profile' then
    select id into v_user from public.profiles where id = p_target_id;
    select jsonb_build_object(
      'display_name', p.display_name, 'bio', p.bio, 'motivation', p.motivation, 'city', p.city,
      'conversation', coalesce((
        select jsonb_agg(jsonb_build_object('from', case when x.sender_id = me then 'signalant' else 'signale' end,
                                            'body', x.body, 'at', x.created_at) order by x.created_at)
        from (
          select msg.* from public.messages msg
          join public.matches m on m.id = msg.match_id
          where m.user_a = least(me, p.id) and m.user_b = greatest(me, p.id)
          order by msg.created_at desc limit 30
        ) x), '[]'::jsonb))
      into v_snapshot
    from public.profiles p where p.id = p_target_id;
  elsif p_target_type = 'photo' then
    select user_id, jsonb_build_object('path', path) into v_user, v_snapshot from public.photos where id = p_target_id;
  elsif p_target_type = 'message' then
    select msg.sender_id, jsonb_build_object('body', msg.body, 'at', msg.created_at)
      into v_user, v_snapshot
    from public.messages msg
    where msg.id = p_target_id and public.is_match_participant(msg.match_id, me) and msg.sender_id <> me;
  elsif p_target_type = 'post' then
    select author_id, jsonb_build_object('body', body, 'image_path', image_path, 'at', created_at)
      into v_user, v_snapshot from public.posts where id = p_target_id;
  elsif p_target_type = 'comment' then
    select author_id, jsonb_build_object('body', body, 'post_id', post_id, 'at', created_at)
      into v_user, v_snapshot from public.comments where id = p_target_id;
  else
    raise exception 'Type de signalement inconnu.';
  end if;

  if v_user is null then
    raise exception 'Contenu introuvable.';
  end if;
  if v_user = me then
    raise exception 'Tu ne peux pas te signaler toi-même.';
  end if;

  v_severity := case
    when p_reason in ('mineur', 'menace') then 4
    when p_reason in ('contenu_explicite', 'faux_profil', 'tromperie', 'arnaque') then 3
    when p_reason in ('harcelement', 'insistance', 'sexe_uniquement', 'haine') then 2
    else 1 end;

  insert into public.reports (reporter_id, target_type, target_id, target_user_id, reason, details, severity, snapshot)
  values (me, p_target_type, p_target_id, v_user, p_reason, left(coalesce(p_details, ''), 2000), v_severity, v_snapshot)
  returning id into v_id;

  -- Masquage automatique en attendant la décision humaine
  if p_target_type in ('post', 'comment') then
    select count(distinct reporter_id) into v_reporters from public.reports
      where target_type = p_target_type and target_id = p_target_id and status = 'open';
    if v_reporters >= 3 or v_severity = 4 then
      if p_target_type = 'post' then
        update public.posts set auto_hidden = true where id = p_target_id;
      else
        update public.comments set auto_hidden = true where id = p_target_id;
      end if;
    end if;
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Vérification par selfie
-- ---------------------------------------------------------------------
create or replace function public.request_verification()
returns public.verification_requests
language plpgsql security definer set search_path = public
as $$
declare
  r public.verification_requests;
  gestures text[] := array[
    'la main droite ouverte à côté du visage',
    'le pouce levé de la main gauche',
    'deux doigts en V près de la joue',
    'la main posée sur le front',
    'l''index pointé vers le haut',
    'un cœur avec les deux mains',
    'trois doigts levés de la main droite'
  ];
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Crée d''abord ton profil.';
  end if;
  select * into r from public.verification_requests
    where user_id = auth.uid() and status in ('awaiting_photo', 'pending')
    order by created_at desc limit 1;
  if r.id is not null then
    return r;
  end if;
  insert into public.verification_requests (user_id, gesture)
  values (auth.uid(), gestures[1 + floor(random() * array_length(gestures, 1))::int])
  returning * into r;
  return r;
end;
$$;

create or replace function public.submit_verification(p_request uuid, p_path text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_path not like auth.uid()::text || '/%' then
    raise exception 'Chemin invalide.';
  end if;
  update public.verification_requests
    set path = p_path, status = 'pending', submitted_at = now()
    where id = p_request and user_id = auth.uid() and status in ('awaiting_photo', 'pending');
  if not found then
    raise exception 'Demande de vérification introuvable.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Avis de modération : lecture et recours
-- ---------------------------------------------------------------------
create or replace function public.appeal_notice(p_notice uuid, p_text text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if char_length(btrim(coalesce(p_text, ''))) < 10 then
    raise exception 'Explique ton recours en quelques phrases.';
  end if;
  update public.member_notices
    set appeal = left(p_text, 2000), appeal_at = now(), appeal_status = 'pending'
    where id = p_notice and user_id = auth.uid() and appeal_at is null
      and kind in ('refus', 'avertissement', 'suspension', 'bannissement', 'contenu_retire', 'photo_refusee');
  if not found then
    raise exception 'Recours impossible sur cet avis (déjà contesté ou non contestable).';
  end if;
end;
$$;

create or replace function public.mark_notices_read()
returns void
language sql security definer set search_path = public
as $$
  update public.member_notices set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

-- ---------------------------------------------------------------------
-- Présence et fin de suspension
-- ---------------------------------------------------------------------
create or replace function public.touch_last_seen()
returns void
language sql security definer set search_path = public
as $$
  update public.profiles
    set last_seen_at = now(),
        status = case when status = 'suspended' and suspended_until <= now() then 'active' else status end,
        suspended_until = case when status = 'suspended' and suspended_until <= now() then null else suspended_until end
    where id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- RGPD : export et suppression du compte
-- ---------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'exporte_le', now(),
    'compte', (select jsonb_build_object('email', u.email, 'cree_le', u.created_at) from auth.users u where u.id = auth.uid()),
    'profil', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'photos', coalesce((select jsonb_agg(to_jsonb(x)) from public.photos x where x.user_id = auth.uid()), '[]'),
    'verifications', coalesce((select jsonb_agg(jsonb_build_object('statut', v.status, 'cree_le', v.created_at, 'decide_le', v.decided_at))
                               from public.verification_requests v where v.user_id = auth.uid()), '[]'),
    'likes_donnes', coalesce((select jsonb_agg(jsonb_build_object('membre', l.liked_id, 'le', l.created_at)) from public.likes l where l.liker_id = auth.uid()), '[]'),
    'matchs', coalesce((select jsonb_agg(jsonb_build_object(
                  'match', m.id, 'le', m.created_at,
                  'messages', coalesce((select jsonb_agg(jsonb_build_object('de_moi', x.sender_id = auth.uid(), 'texte', x.body, 'le', x.created_at) order by x.created_at)
                                        from public.messages x where x.match_id = m.id), '[]')))
                from public.matches m where m.user_a = auth.uid() or m.user_b = auth.uid()), '[]'),
    'liens_partenaires', coalesce((select jsonb_agg(to_jsonb(x)) from public.partner_links x where x.requester_id = auth.uid() or x.partner_id = auth.uid()), '[]'),
    'blocages', coalesce((select jsonb_agg(jsonb_build_object('membre', b.blocked_id, 'le', b.created_at)) from public.blocks b where b.blocker_id = auth.uid()), '[]'),
    'publications', coalesce((select jsonb_agg(to_jsonb(x)) from public.posts x where x.author_id = auth.uid()), '[]'),
    'commentaires', coalesce((select jsonb_agg(to_jsonb(x)) from public.comments x where x.author_id = auth.uid()), '[]'),
    'groupes', coalesce((select jsonb_agg(g.name) from public.group_members gm join public.groups g on g.id = gm.group_id where gm.user_id = auth.uid()), '[]'),
    'signalements_faits', coalesce((select jsonb_agg(jsonb_build_object('motif', r.reason, 'statut', r.status, 'le', r.created_at)) from public.reports r where r.reporter_id = auth.uid()), '[]'),
    'avis_de_moderation', coalesce((select jsonb_agg(to_jsonb(n)) from public.member_notices n where n.user_id = auth.uid()), '[]')
  );
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public, auth
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Connexion requise.';
  end if;
  -- Les fichiers (photos, selfies, images) sont supprimés par l'application avant cet appel.
  delete from auth.users where id = me;
end;
$$;

-- Liste des personnes que j'ai bloquées (leur carte publique m'est masquée)
create or replace function public.my_blocks()
returns table (blocked_id uuid, display_name text, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select b.blocked_id, p.display_name, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

-- Liens de partenaires me concernant, avec les pseudos
create or replace function public.my_partner_links()
returns table (id uuid, other_id uuid, other_name text, label text, status text, incoming boolean, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select l.id,
         case when l.requester_id = auth.uid() then l.partner_id else l.requester_id end,
         o.display_name, l.label, l.status, l.partner_id = auth.uid(), l.created_at
  from public.partner_links l
  join public.profiles o on o.id = case when l.requester_id = auth.uid() then l.partner_id else l.requester_id end
  where l.requester_id = auth.uid() or l.partner_id = auth.uid()
  order by l.created_at desc;
$$;

-- Partenaires affichés sur le profil d'un membre
create or replace function public.member_partners(p_user uuid)
returns table (partner_id uuid, display_name text, label text)
language sql stable security definer set search_path = public
as $$
  select o.id, o.display_name, l.label
  from public.partner_links l
  join public.profiles o on o.id = case when l.requester_id = p_user then l.partner_id else l.requester_id end
  where (l.requester_id = p_user or l.partner_id = p_user)
    and l.status = 'accepted'
    and public.is_active()
    and o.status = 'active'
    and not public.is_blocked_between(auth.uid(), o.id)
    and not public.is_blocked_between(auth.uid(), p_user);
$$;
