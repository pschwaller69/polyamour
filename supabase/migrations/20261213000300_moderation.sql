-- =====================================================================
-- Polyamour : fonctions de l'espace modérateur
-- Toutes vérifient le rôle, écrivent au journal et motivent la décision
-- auprès du membre (exigence DSA).
-- =====================================================================

create or replace function public.assert_moderator()
returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_moderator() then
    raise exception 'Réservé à l''équipe de modération.' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- Compteurs pour les badges de l'espace modérateur
create or replace function public.mod_queue_counts()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.assert_moderator();
  return jsonb_build_object(
    'profiles', (select count(*) from public.profiles where status = 'pending'),
    'flagged', (select count(*) from public.profiles where status = 'active' and auto_flagged_at is not null),
    'photos', (select count(*) from public.photos ph join public.profiles p on p.id = ph.user_id
               where ph.status = 'pending' and p.status in ('active', 'suspended')),
    'verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'reports', (select count(*) from public.reports where status = 'open'),
    'appeals', (select count(*) from public.member_notices where appeal_status = 'pending')
  );
end;
$$;

-- Valider, demander un complément ou refuser un profil
create or replace function public.mod_review_profile(p_user uuid, p_decision text, p_message text default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  p public.profiles;
begin
  perform public.assert_moderator();
  select * into p from public.profiles where id = p_user for update;
  if p.id is null then
    raise exception 'Profil introuvable.';
  end if;
  if p_user = auth.uid() then
    raise exception 'Un autre membre de l''équipe doit valider ton propre profil.';
  end if;

  if p_decision = 'approve' then
    if p.status not in ('pending', 'needs_info', 'active') then
      raise exception 'Ce profil ne peut pas être validé dans son état actuel (%).', p.status;
    end if;
    update public.profiles
      set status = 'active', activated_at = coalesce(activated_at, now()),
          review_flags = '{}', auto_flagged_at = null, moderator_message = null
      where id = p_user;
    update public.photos set status = 'approved', reviewed_at = now() where user_id = p_user and status = 'pending';
    if p.status <> 'active' then
      perform public.notify_member(p_user, 'validation',
        coalesce(nullif(btrim(p_message), ''), 'Bienvenue sur Polyamour ! Ton profil a été validé par l''équipe de modération.'));
    end if;
  elsif p_decision = 'needs_info' then
    if coalesce(btrim(p_message), '') = '' then
      raise exception 'Précise ce qu''il faut compléter.';
    end if;
    update public.profiles set status = 'needs_info', moderator_message = p_message where id = p_user;
    perform public.notify_member(p_user, 'complement', p_message);
  elsif p_decision = 'refuse' then
    if coalesce(btrim(p_message), '') = '' then
      raise exception 'Un refus doit être motivé.';
    end if;
    update public.profiles set status = 'refused', moderator_message = p_message where id = p_user;
    perform public.notify_member(p_user, 'refus', p_message);
  else
    raise exception 'Décision inconnue.';
  end if;

  perform public.log_moderation('profil_' || p_decision, p_user, 'profile', p_user, p_message);
end;
$$;

-- Valider ou refuser une photo
create or replace function public.mod_review_photo(p_photo uuid, p_approve boolean, p_reason text default null)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  ph public.photos;
begin
  perform public.assert_moderator();
  select * into ph from public.photos where id = p_photo;
  if ph.id is null then
    raise exception 'Photo introuvable.';
  end if;
  update public.photos
    set status = case when p_approve then 'approved' else 'rejected' end,
        rejection_reason = case when p_approve then null else p_reason end,
        reviewed_at = now()
    where id = p_photo;
  if not p_approve then
    perform public.notify_member(ph.user_id, 'photo_refusee',
      coalesce(nullif(btrim(p_reason), ''), 'Une de tes photos ne respecte pas la charte (photos habillées, visage visible, pas de contenu explicite).'));
  end if;
  perform public.log_moderation(case when p_approve then 'photo_validee' else 'photo_refusee' end, ph.user_id, 'photo', p_photo, p_reason);
  return ph.path;
end;
$$;

-- Décider d'une vérification par selfie ; renvoie le chemin du fichier à supprimer
create or replace function public.mod_review_verification(p_request uuid, p_approve boolean, p_message text default null)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  r public.verification_requests;
begin
  perform public.assert_moderator();
  select * into r from public.verification_requests where id = p_request and status = 'pending';
  if r.id is null then
    raise exception 'Demande introuvable ou déjà traitée.';
  end if;
  update public.verification_requests
    set status = case when p_approve then 'approved' else 'rejected' end,
        decided_at = now(), decided_by = auth.uid(), path = null
    where id = p_request;
  if p_approve then
    update public.profiles set verified = true where id = r.user_id;
  end if;
  perform public.notify_member(r.user_id, 'verification',
    case when p_approve then 'Ton profil est vérifié : le badge apparaît désormais sur ton profil. Ton selfie a été supprimé.'
         else coalesce(nullif(btrim(p_message), ''), 'Ta vérification n''a pas pu être validée. Tu peux recommencer depuis ton profil.') || ' Ton selfie a été supprimé.' end);
  perform public.log_moderation(case when p_approve then 'verification_validee' else 'verification_refusee' end,
                                r.user_id, 'verification', p_request, p_message);
  return r.path;
end;
$$;

-- Sanctions : avertissement, suspension, bannissement
create or replace function public.mod_sanction(p_user uuid, p_kind text, p_message text, p_days int default 7, p_report uuid default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  target public.profiles;
begin
  perform public.assert_moderator();
  if coalesce(btrim(p_message), '') = '' then
    raise exception 'Une sanction doit être motivée.';
  end if;
  select * into target from public.profiles where id = p_user;
  if target.id is null then
    raise exception 'Membre introuvable.';
  end if;
  if p_user = auth.uid() then
    raise exception 'Impossible de se sanctionner soi-même.';
  end if;
  if target.role in ('moderator', 'admin') and not public.is_admin() then
    raise exception 'Seul un·e admin peut sanctionner un membre de l''équipe.';
  end if;

  if p_kind = 'avertissement' then
    null;
  elsif p_kind = 'suspension' then
    update public.profiles
      set status = 'suspended', suspended_until = now() + make_interval(days => greatest(1, least(coalesce(p_days, 7), 365)))
      where id = p_user;
  elsif p_kind = 'bannissement' then
    update public.profiles set status = 'banned', hidden = true, suspended_until = null where id = p_user;
    delete from public.push_subscriptions where user_id = p_user;
  else
    raise exception 'Sanction inconnue.';
  end if;

  perform public.notify_member(p_user, p_kind,
    p_message || case when p_kind = 'suspension' then format(' (suspension de %s jours)', coalesce(p_days, 7)) else '' end);
  perform public.log_moderation('sanction_' || p_kind, p_user, 'profile', p_user, p_message);

  if p_report is not null then
    update public.reports
      set status = 'resolved', resolution = p_kind || ' : ' || p_message, handled_by = auth.uid(), handled_at = now()
      where id = p_report;
  end if;
end;
$$;

create or replace function public.mod_lift_sanction(p_user uuid, p_message text default null)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_moderator();
  update public.profiles set status = 'active', suspended_until = null, hidden = false
    where id = p_user and status in ('suspended', 'banned', 'refused');
  if not found then
    raise exception 'Aucune sanction à lever.';
  end if;
  perform public.notify_member(p_user, 'recours',
    coalesce(nullif(btrim(p_message), ''), 'La mesure qui te concernait a été levée. Bon retour sur Polyamour.'));
  perform public.log_moderation('sanction_levee', p_user, 'profile', p_user, p_message);
end;
$$;

-- Retirer un contenu (publication, commentaire, message, photo)
create or replace function public.mod_remove_content(p_type text, p_id uuid, p_message text, p_report uuid default null)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid;
  v_path text;
begin
  perform public.assert_moderator();
  if coalesce(btrim(p_message), '') = '' then
    raise exception 'Le retrait doit être motivé.';
  end if;
  if p_type = 'post' then
    update public.posts set removed = true, removed_reason = p_message where id = p_id returning author_id, image_path into v_user, v_path;
  elsif p_type = 'comment' then
    update public.comments set removed = true, removed_reason = p_message where id = p_id returning author_id into v_user;
  elsif p_type = 'message' then
    delete from public.messages where id = p_id returning sender_id into v_user;
  elsif p_type = 'photo' then
    update public.photos set status = 'rejected', rejection_reason = p_message, reviewed_at = now()
      where id = p_id returning user_id, path into v_user, v_path;
  else
    raise exception 'Type de contenu inconnu.';
  end if;
  if v_user is null then
    raise exception 'Contenu introuvable.';
  end if;
  perform public.notify_member(v_user, 'contenu_retire', p_message);
  perform public.log_moderation('contenu_retire', v_user, p_type, p_id, p_message);
  if p_report is not null then
    update public.reports
      set status = 'resolved', resolution = 'contenu retiré : ' || p_message, handled_by = auth.uid(), handled_at = now()
      where id = p_report;
  end if;
  return v_path;
end;
$$;

-- Remettre en ligne un contenu masqué automatiquement à tort
create or replace function public.mod_restore_content(p_type text, p_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_moderator();
  if p_type = 'post' then
    update public.posts set auto_hidden = false, removed = false, removed_reason = null where id = p_id;
  elsif p_type = 'comment' then
    update public.comments set auto_hidden = false, removed = false, removed_reason = null where id = p_id;
  else
    raise exception 'Type de contenu inconnu.';
  end if;
  perform public.log_moderation('contenu_restaure', null, p_type, p_id, null);
end;
$$;

create or replace function public.mod_resolve_report(p_report uuid, p_status text, p_resolution text default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  r public.reports;
begin
  perform public.assert_moderator();
  if p_status not in ('resolved', 'dismissed') then
    raise exception 'Statut inconnu.';
  end if;
  update public.reports
    set status = p_status, resolution = p_resolution, handled_by = auth.uid(), handled_at = now()
    where id = p_report returning * into r;
  if r.id is null then
    raise exception 'Signalement introuvable.';
  end if;
  -- Un signalement classé sans suite remet en ligne le contenu masqué automatiquement
  if p_status = 'dismissed' and r.target_type in ('post', 'comment')
     and not exists (select 1 from public.reports where target_type = r.target_type and target_id = r.target_id and status = 'open') then
    if r.target_type = 'post' then
      update public.posts set auto_hidden = false where id = r.target_id;
    else
      update public.comments set auto_hidden = false where id = r.target_id;
    end if;
  end if;
  perform public.log_moderation('signalement_' || p_status, r.target_user_id, 'report', p_report, p_resolution);
end;
$$;

create or replace function public.mod_add_note(p_user uuid, p_note text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_moderator();
  insert into public.moderator_notes (user_id, author_id, note) values (p_user, auth.uid(), p_note);
end;
$$;

create or replace function public.mod_answer_appeal(p_notice uuid, p_accept boolean, p_answer text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  n public.member_notices;
begin
  perform public.assert_moderator();
  if coalesce(btrim(p_answer), '') = '' then
    raise exception 'La réponse au recours doit être motivée.';
  end if;
  update public.member_notices
    set appeal_status = case when p_accept then 'accepted' else 'rejected' end, appeal_answer = p_answer
    where id = p_notice and appeal_status = 'pending' returning * into n;
  if n.id is null then
    raise exception 'Recours introuvable ou déjà traité.';
  end if;
  if p_accept and n.kind in ('suspension', 'bannissement', 'refus') then
    update public.profiles set status = 'active', suspended_until = null, hidden = false,
                               activated_at = coalesce(activated_at, now())
      where id = n.user_id;
  end if;
  perform public.notify_member(n.user_id, 'recours',
    case when p_accept then 'Ton recours a été accepté. ' else 'Ton recours a été examiné et la décision est maintenue. ' end || p_answer);
  perform public.log_moderation(case when p_accept then 'recours_accepte' else 'recours_rejete' end, n.user_id, 'notice', p_notice, p_answer);
end;
$$;

-- Historique complet d'un membre pour l'équipe
create or replace function public.mod_member_file(p_user uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.assert_moderator();
  return jsonb_build_object(
    'profile', (select to_jsonb(p) - 'lat' - 'lng' || jsonb_build_object('age', public.age_of(p.birthdate))
                from public.profiles p where p.id = p_user),
    'photos', coalesce((select jsonb_agg(to_jsonb(x) order by x.position, x.created_at) from public.photos x where x.user_id = p_user), '[]'),
    'reports_received', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from public.reports r where r.target_user_id = p_user), '[]'),
    'reports_made', (select count(*) from public.reports r where r.reporter_id = p_user),
    'notices', coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at desc) from public.member_notices n where n.user_id = p_user), '[]'),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('note', x.note, 'at', x.created_at, 'author', a.display_name) order by x.created_at desc)
                       from public.moderator_notes x left join public.profiles a on a.id = x.author_id where x.user_id = p_user), '[]'),
    'log', coalesce((select jsonb_agg(jsonb_build_object('action', l.action, 'note', l.note, 'at', l.created_at, 'by', a.display_name) order by l.created_at desc)
                     from public.moderation_log l left join public.profiles a on a.id = l.moderator_id where l.target_user_id = p_user), '[]'),
    'stats', jsonb_build_object(
      'likes_24h', (select count(*) from public.likes where liker_id = p_user and created_at > now() - interval '24 hours'),
      'matches', (select count(*) from public.matches where user_a = p_user or user_b = p_user),
      'posts', (select count(*) from public.posts where author_id = p_user),
      'blocked_by', (select count(*) from public.blocks where blocked_id = p_user)
    )
  );
end;
$$;

-- Recherche de membres (par pseudo ou ville)
create or replace function public.mod_search_members(p_query text default '', p_status text default null)
returns table (id uuid, display_name text, age int, city text, status text, role text, verified boolean,
               created_at timestamptz, last_seen_at timestamptz, reports int)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
begin
  perform public.assert_moderator();
  return query
  select p.id, p.display_name, public.age_of(p.birthdate), p.city, p.status, p.role, p.verified,
         p.created_at, p.last_seen_at,
         (select count(*)::int from public.reports r where r.target_user_id = p.id)
  from public.profiles p
  where (coalesce(p_query, '') = '' or p.display_name ilike '%' || p_query || '%' or p.city ilike '%' || p_query || '%')
    and (p_status is null or p.status = p_status)
  order by p.created_at desc
  limit 100;
end;
$$;

-- Attribution des rôles (admin uniquement)
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux admins.' using errcode = 'insufficient_privilege';
  end if;
  if p_role not in ('member', 'moderator', 'admin') then
    raise exception 'Rôle inconnu.';
  end if;
  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'Demande à un·e autre admin de retirer ton rôle.';
  end if;
  update public.profiles set role = p_role where id = p_user;
  perform public.log_moderation('role_' || p_role, p_user, 'profile', p_user, null);
end;
$$;

-- ---------------------------------------------------------------------
-- Conservation des données (à planifier avec pg_cron, voir supabase/cron.sql)
-- ---------------------------------------------------------------------
create or replace function public.purge_retention()
returns void
language plpgsql security definer set search_path = public, auth
as $$
begin
  -- Comptes inactifs depuis 2 ans (l'e-mail d'avertissement est envoyé un mois avant, voir README)
  delete from auth.users u
    using public.profiles p
    where p.id = u.id and p.last_seen_at < now() - interval '2 years' and p.role = 'member';
  -- Comptes jamais finalisés depuis 90 jours
  delete from auth.users u
    using public.profiles p
    where p.id = u.id and p.status = 'draft' and p.updated_at < now() - interval '90 days';
  -- Journaux de modération : 1 an
  delete from public.moderation_log where created_at < now() - interval '1 year';
  -- Demandes de vérification closes : 30 jours
  delete from public.verification_requests where status in ('approved', 'rejected') and decided_at < now() - interval '30 days';
end;
$$;
