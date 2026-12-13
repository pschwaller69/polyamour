-- =====================================================================
-- Polyamour : fonctions utilitaires, déclencheurs et règles métier
-- =====================================================================

-- ---------------------------------------------------------------------
-- Fonctions d'aide (security definer : lisent profiles sans boucle RLS)
-- ---------------------------------------------------------------------
create or replace function public.is_active(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid
      and (p.status = 'active'
           or (p.status = 'suspended' and p.suspended_until is not null and p.suspended_until <= now()))
  );
$$;

create or replace function public.is_moderator(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid and p.role in ('moderator', 'admin') and p.status not in ('banned', 'refused')
  );
$$;

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.role = 'admin' and p.status not in ('banned', 'refused'));
$$;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.is_match_participant(m uuid, uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.matches where id = m and (user_a = uid or user_b = uid));
$$;

create or replace function public.age_of(d date)
returns int language sql stable
as $$ select date_part('year', age(current_date, d))::int; $$;

-- Distance en km entre deux points (formule de haversine)
create or replace function public.km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable
as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ));
$$;

-- Distance affichée : arrondie à 5 km pour ne jamais révéler de position précise
create or replace function public.fuzzy_km(km double precision)
returns int language sql immutable
as $$ select greatest(5, (ceil(km / 5.0) * 5)::int); $$;

-- Le rôle courant est-il un appel d'un membre (API) et pas un traitement interne ?
create or replace function public.is_end_user_call()
returns boolean language sql stable
as $$ select current_user in ('authenticated', 'anon'); $$;

-- ---------------------------------------------------------------------
-- Détection automatique de signaux « juste sexe » / contournement
-- (le profil est seulement envoyé en relecture approfondie, jamais refusé
-- automatiquement : la décision reste humaine)
-- ---------------------------------------------------------------------
create or replace function public.detect_flags(txt text)
returns text[]
language plpgsql immutable
as $$
declare
  t text := lower(coalesce(txt, ''));
  flags text[] := '{}';
begin
  if t ~ '(plan[s]? ?cul|\mpc\M|plan d.un soir|coup d.un soir|sans lendemain|juste (du |pour le )?(sexe|cul|fun)|\mcul\M|baise|baiser|sexfriend|sex ?friend|\mnsfw\M|nudes?\M|\mfwb\M|\mons\M)' then
    flags := flags || 'mots_sexuels'::text;
  end if;
  if t ~ '(libertin|[ée]changis|swing|club (libertin|échangiste)|candaulis|cuckold|\mcuck\M|gang ?bang|\mtrio\M|plan [àa] (3|trois))' then
    flags := flags || 'libertinage'::text;
  end if;
  if t ~ '(onlyfans|\mmym\M|escort|tarif|rémun|remun|cadeau(x)? contre|massage (érotique|tantrique|naturiste))' then
    flags := flags || 'commercial'::text;
  end if;
  if t ~ '(snap(chat)?|whats ?app|telegram|insta(gram)?|kik|\m0[67][ .-]?\d\d|\+33|\+32|\+41|@[a-z0-9_.]+\.(com|fr))' then
    flags := flags || 'contact_externe'::text;
  end if;
  return flags;
end;
$$;

-- ---------------------------------------------------------------------
-- Profils : protection des colonnes sensibles + validation à la soumission
-- ---------------------------------------------------------------------
create or replace function public.profiles_guard()
returns trigger
-- security invoker : current_user distingue un appel de membre d'un traitement interne
language plpgsql set search_path = public
as $$
declare
  photo_count int;
  new_flags text[];
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if public.age_of(new.birthdate) < 18 then
      raise exception 'Polyamour est réservé aux personnes majeures.' using errcode = 'check_violation';
    end if;
    if public.is_end_user_call() then
      new.role := 'member';
      new.status := 'draft';
      new.verified := false;
      new.review_flags := '{}';
      new.auto_flagged_at := null;
      new.moderator_message := null;
      new.suspended_until := null;
      new.activated_at := null;
      new.submitted_at := null;
    end if;
    return new;
  end if;

  -- UPDATE
  if public.is_end_user_call() then
    -- Champs réservés à la modération
    new.role := old.role;
    new.verified := old.verified;
    new.review_flags := old.review_flags;
    new.auto_flagged_at := old.auto_flagged_at;
    new.moderator_message := old.moderator_message;
    new.suspended_until := old.suspended_until;
    new.activated_at := old.activated_at;
    new.submitted_at := old.submitted_at;
    new.created_at := old.created_at;
    -- La date de naissance ne change plus une fois le profil soumis
    if old.status <> 'draft' then
      new.birthdate := old.birthdate;
    end if;
    -- Seule transition autorisée : brouillon / complément demandé -> en attente
    if new.status is distinct from old.status then
      if not (old.status in ('draft', 'needs_info') and new.status = 'pending') then
        new.status := old.status;
      end if;
    end if;
  end if;

  if public.age_of(new.birthdate) < 18 then
    raise exception 'Polyamour est réservé aux personnes majeures.' using errcode = 'check_violation';
  end if;

  -- Soumission du dossier : contrôle complet
  if new.status = 'pending' and old.status is distinct from 'pending' then
    if new.charter_accepted_at is null or new.sensitive_data_consent_at is null or new.terms_accepted_at is null then
      raise exception 'La charte, les CGU et le consentement sont obligatoires.' using errcode = 'check_violation';
    end if;
    if cardinality(new.looking_for) = 0 then
      raise exception 'Indique ce que tu cherches.' using errcode = 'check_violation';
    end if;
    if char_length(btrim(new.motivation)) < 150 then
      raise exception 'Ta présentation de ton rapport au polyamour doit faire au moins 150 caractères.' using errcode = 'check_violation';
    end if;
    if char_length(btrim(new.scenario_answer)) < 30 then
      raise exception 'Réponds à la mise en situation en quelques phrases.' using errcode = 'check_violation';
    end if;
    if new.relationship_status = 'en_relation' and new.partners_informed <> 'oui' then
      raise exception 'Sur Polyamour, tes partenaires actuel·les doivent être au courant de ta démarche.' using errcode = 'check_violation';
    end if;
    select count(*) into photo_count from public.photos where user_id = new.id and status <> 'rejected';
    if photo_count < 1 then
      raise exception 'Ajoute au moins une photo où ton visage est visible.' using errcode = 'check_violation';
    end if;
    new.submitted_at := now();
    new.moderator_message := null;
  end if;

  -- Signaux automatiques sur les textes libres
  if new.bio is distinct from old.bio or new.motivation is distinct from old.motivation
     or new.scenario_answer is distinct from old.scenario_answer or new.display_name is distinct from old.display_name
     or new.boundaries is distinct from old.boundaries or (new.status = 'pending' and old.status is distinct from 'pending') then
    new_flags := public.detect_flags(concat_ws(' ', new.display_name, new.bio, new.motivation, new.scenario_answer, new.boundaries));
    if char_length(btrim(new.motivation)) between 1 and 200 then
      new_flags := new_flags || 'reponses_courtes'::text;
    end if;
    if new.motivation <> '' and new.motivation = new.scenario_answer then
      new_flags := new_flags || 'copier_coller'::text;
    end if;
    if cardinality(new_flags) > 0 and not (new_flags <@ old.review_flags) then
      new.review_flags := (select array_agg(distinct f) from unnest(old.review_flags || new_flags) f);
      new.auto_flagged_at := now();
    end if;
  end if;

  return new;
end;
$$;

create trigger profiles_guard_ins before insert on public.profiles
  for each row execute function public.profiles_guard();
create trigger profiles_guard_upd before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------
-- Photos : 6 maximum, statut contrôlé par la modération
-- ---------------------------------------------------------------------
create or replace function public.photos_guard()
returns trigger
-- security invoker : current_user distingue un appel de membre d'un traitement interne
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.photos where user_id = new.user_id and status <> 'rejected') >= 6 then
      raise exception 'Six photos maximum.' using errcode = 'check_violation';
    end if;
    if new.path not like new.user_id::text || '/%' then
      raise exception 'Chemin de photo invalide.' using errcode = 'check_violation';
    end if;
    if public.is_end_user_call() then
      new.status := 'pending';
      new.rejection_reason := null;
      new.reviewed_at := null;
    end if;
  elsif public.is_end_user_call() then
    new.status := old.status;
    new.rejection_reason := old.rejection_reason;
    new.reviewed_at := old.reviewed_at;
    new.path := old.path;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

create trigger photos_guard_ins before insert on public.photos
  for each row execute function public.photos_guard();
create trigger photos_guard_upd before update on public.photos
  for each row execute function public.photos_guard();

-- ---------------------------------------------------------------------
-- Likes : limites quotidiennes (période d'essai de 14 jours) + création du match
-- ---------------------------------------------------------------------
create or replace function public.likes_before()
returns trigger
-- security invoker : current_user distingue un appel de membre d'un traitement interne
language plpgsql set search_path = public
as $$
declare
  me public.profiles;
  today_count int;
  daily_limit int;
begin
  select * into me from public.profiles where id = new.liker_id;
  daily_limit := case when me.activated_at is null or me.activated_at > now() - interval '14 days' then 20 else 100 end;
  select count(*) into today_count from public.likes
    where liker_id = new.liker_id and created_at > now() - interval '24 hours';
  if today_count >= daily_limit then
    raise exception 'Limite de % likes par 24 h atteinte. Reviens demain !', daily_limit using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger likes_before_ins before insert on public.likes
  for each row execute function public.likes_before();

create or replace function public.likes_after()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.likes where liker_id = new.liked_id and liked_id = new.liker_id) then
    insert into public.matches (user_a, user_b)
    values (least(new.liker_id, new.liked_id), greatest(new.liker_id, new.liked_id))
    on conflict (user_a, user_b) do nothing;
  end if;
  return new;
end;
$$;

create trigger likes_after_ins after insert on public.likes
  for each row execute function public.likes_after();

-- ---------------------------------------------------------------------
-- Messages : limite des nouvelles conversations pendant l'essai + horodatage
-- ---------------------------------------------------------------------
create or replace function public.messages_before()
returns trigger
-- security invoker : current_user distingue un appel de membre d'un traitement interne
language plpgsql set search_path = public
as $$
declare
  me public.profiles;
  new_convos int;
begin
  if public.is_end_user_call() then
    new.created_at := now();
    new.read_at := null;
  end if;
  if not exists (select 1 from public.messages where match_id = new.match_id and sender_id = new.sender_id) then
    select * into me from public.profiles where id = new.sender_id;
    if me.activated_at is null or me.activated_at > now() - interval '14 days' then
      select count(distinct m.match_id) into new_convos
      from public.messages m
      where m.sender_id = new.sender_id
        and m.created_at > now() - interval '24 hours'
        and not exists (
          select 1 from public.messages m2
          where m2.match_id = m.match_id and m2.sender_id = new.sender_id and m2.created_at < m.created_at
        );
      if new_convos >= 5 then
        raise exception 'Pendant tes 14 premiers jours, tu peux ouvrir 5 nouvelles conversations par 24 h.' using errcode = 'check_violation';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger messages_before_ins before insert on public.messages
  for each row execute function public.messages_before();

create or replace function public.messages_after()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.matches set last_message_at = new.created_at where id = new.match_id;
  return new;
end;
$$;

create trigger messages_after_ins after insert on public.messages
  for each row execute function public.messages_after();

-- ---------------------------------------------------------------------
-- Blocage : supprime match, likes et liens de partenaires entre les deux
-- ---------------------------------------------------------------------
create or replace function public.blocks_after()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.matches
    where user_a = least(new.blocker_id, new.blocked_id) and user_b = greatest(new.blocker_id, new.blocked_id);
  delete from public.likes
    where (liker_id = new.blocker_id and liked_id = new.blocked_id) or (liker_id = new.blocked_id and liked_id = new.blocker_id);
  delete from public.partner_links
    where (requester_id = new.blocker_id and partner_id = new.blocked_id) or (requester_id = new.blocked_id and partner_id = new.blocker_id);
  return new;
end;
$$;

create trigger blocks_after_ins after insert on public.blocks
  for each row execute function public.blocks_after();

-- ---------------------------------------------------------------------
-- Liens de partenaires : seul·e la personne invitée peut accepter
-- ---------------------------------------------------------------------
create or replace function public.partner_links_guard()
returns trigger
-- security invoker : current_user distingue un appel de membre d'un traitement interne
language plpgsql set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if public.is_end_user_call() then
      new.status := 'pending';
      new.accepted_at := null;
    end if;
  elsif public.is_end_user_call() then
    new.requester_id := old.requester_id;
    new.partner_id := old.partner_id;
    if new.status is distinct from old.status then
      if not (old.status = 'pending' and new.status = 'accepted' and auth.uid() = old.partner_id) then
        new.status := old.status;
      else
        new.accepted_at := now();
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger partner_links_guard_ins before insert on public.partner_links
  for each row execute function public.partner_links_guard();
create trigger partner_links_guard_upd before update on public.partner_links
  for each row execute function public.partner_links_guard();

-- ---------------------------------------------------------------------
-- Publications et commentaires : seule la modération retire un contenu
-- ---------------------------------------------------------------------
create or replace function public.content_guard()
returns trigger
-- security invoker : current_user distingue un appel de membre d'un traitement interne
language plpgsql set search_path = public
as $$
begin
  if public.is_end_user_call() then
    if tg_op = 'INSERT' then
      new.removed := false;
      new.removed_reason := null;
      new.auto_hidden := false;
      new.created_at := now();
    else
      new.removed := old.removed;
      new.removed_reason := old.removed_reason;
      new.auto_hidden := old.auto_hidden;
      new.author_id := old.author_id;
      new.created_at := old.created_at;
      if tg_table_name = 'posts' then
        new.edited_at := now();
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger posts_guard before insert or update on public.posts
  for each row execute function public.content_guard();
create trigger comments_guard before insert or update on public.comments
  for each row execute function public.content_guard();

-- ---------------------------------------------------------------------
-- Journal de modération et avis aux membres
-- ---------------------------------------------------------------------
create or replace function public.log_moderation(p_action text, p_user uuid, p_type text, p_target uuid, p_note text)
returns void
language sql security definer set search_path = public
as $$
  insert into public.moderation_log (moderator_id, action, target_user_id, target_type, target_id, note)
  values (auth.uid(), p_action, p_user, p_type, p_target, p_note);
$$;

create or replace function public.notify_member(p_user uuid, p_kind text, p_message text)
returns void
language sql security definer set search_path = public
as $$
  insert into public.member_notices (user_id, kind, message) values (p_user, p_kind, p_message);
$$;
