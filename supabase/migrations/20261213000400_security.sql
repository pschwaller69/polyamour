-- =====================================================================
-- Polyamour : règles d'accès (RLS), stockage des fichiers, droits, données
-- =====================================================================

alter table public.profiles enable row level security;
alter table public.photos enable row level security;
alter table public.verification_requests enable row level security;
alter table public.likes enable row level security;
alter table public.passes enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.partner_links enable row level security;
alter table public.blocks enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_reactions enable row level security;
alter table public.reports enable row level security;
alter table public.member_notices enable row level security;
alter table public.moderator_notes enable row level security;
alter table public.moderation_log enable row level security;
alter table public.push_subscriptions enable row level security;

-- Profils : chacun ne lit que sa propre ligne (les autres passent par member_cards)
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_moderator());
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Photos
create policy photos_select on public.photos for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_moderator()
    or (status = 'approved' and public.is_active() and public.is_active(user_id)
        and not public.is_blocked_between(auth.uid(), user_id))
  );
create policy photos_insert on public.photos for insert to authenticated
  with check (user_id = auth.uid());
create policy photos_update on public.photos for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy photos_delete on public.photos for delete to authenticated
  using (user_id = auth.uid());

-- Vérifications : lecture par le membre et l'équipe, écriture via RPC
create policy verification_select on public.verification_requests for select to authenticated
  using (user_id = auth.uid() or public.is_moderator());

-- Likes
create or replace function public.can_like(target uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles me where me.id = auth.uid() and me.match_enabled)
     and exists (select 1 from public.profiles o where o.id = target and o.status = 'active' and o.match_enabled and not o.hidden)
     and not public.is_blocked_between(auth.uid(), target);
$$;

create policy likes_select on public.likes for select to authenticated
  using (liker_id = auth.uid());
create policy likes_insert on public.likes for insert to authenticated
  with check (
    liker_id = auth.uid()
    and public.is_active()
    and public.can_like(liked_id)
  );
create policy likes_delete on public.likes for delete to authenticated
  using (liker_id = auth.uid());

-- Passer
create policy passes_all on public.passes for all to authenticated
  using (passer_id = auth.uid()) with check (passer_id = auth.uid());

-- Matchs
create policy matches_select on public.matches for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

-- Messages : uniquement entre personnes qui ont matché
create policy messages_select on public.messages for select to authenticated
  using (public.is_match_participant(match_id));
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_active()
    and exists (
      select 1 from public.matches m
      where m.id = match_id and (m.user_a = auth.uid() or m.user_b = auth.uid())
        and public.is_active(case when m.user_a = auth.uid() then m.user_b else m.user_a end)
    )
  );

-- Liens entre partenaires
create policy partner_links_select on public.partner_links for select to authenticated
  using (
    requester_id = auth.uid() or partner_id = auth.uid() or public.is_moderator()
    or (status = 'accepted' and public.is_active()
        and not public.is_blocked_between(auth.uid(), requester_id)
        and not public.is_blocked_between(auth.uid(), partner_id))
  );
create policy partner_links_insert on public.partner_links for insert to authenticated
  with check (
    requester_id = auth.uid() and public.is_active() and public.is_active(partner_id)
    and not public.is_blocked_between(auth.uid(), partner_id)
  );
create policy partner_links_update on public.partner_links for update to authenticated
  using (partner_id = auth.uid()) with check (partner_id = auth.uid());
create policy partner_links_delete on public.partner_links for delete to authenticated
  using (requester_id = auth.uid() or partner_id = auth.uid());

-- Blocages
create policy blocks_select on public.blocks for select to authenticated
  using (blocker_id = auth.uid());
create policy blocks_insert on public.blocks for insert to authenticated
  with check (blocker_id = auth.uid());
create policy blocks_delete on public.blocks for delete to authenticated
  using (blocker_id = auth.uid());

-- Groupes
create policy groups_select on public.groups for select to authenticated
  using (public.is_active() or public.is_moderator());
create policy groups_insert on public.groups for insert to authenticated
  with check (public.is_moderator());
create policy groups_update on public.groups for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());

create policy group_members_select on public.group_members for select to authenticated
  using (public.is_active() or public.is_moderator());
create policy group_members_insert on public.group_members for insert to authenticated
  with check (user_id = auth.uid() and public.is_active());
create policy group_members_delete on public.group_members for delete to authenticated
  using (user_id = auth.uid());

-- Publications
create policy posts_select on public.posts for select to authenticated
  using (
    author_id = auth.uid() or public.is_moderator()
    or (not removed and not auto_hidden and public.is_active() and not public.is_blocked_between(auth.uid(), author_id))
  );
create policy posts_insert on public.posts for insert to authenticated
  with check (
    author_id = auth.uid() and public.is_active()
    and (group_id is null or exists (select 1 from public.groups g where g.id = group_id and not g.archived))
    and (image_path is null or image_path like auth.uid()::text || '/%')
  );
create policy posts_update on public.posts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy posts_delete on public.posts for delete to authenticated
  using (author_id = auth.uid());

-- Commentaires
create policy comments_select on public.comments for select to authenticated
  using (
    author_id = auth.uid() or public.is_moderator()
    or (not removed and not auto_hidden and public.is_active() and not public.is_blocked_between(auth.uid(), author_id))
  );
create policy comments_insert on public.comments for insert to authenticated
  with check (
    author_id = auth.uid() and public.is_active()
    and exists (select 1 from public.posts p where p.id = post_id and not p.removed and not p.auto_hidden
                and not public.is_blocked_between(auth.uid(), p.author_id))
  );
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = auth.uid());

-- Réactions
create policy reactions_select on public.post_reactions for select to authenticated
  using (public.is_active());
create policy reactions_insert on public.post_reactions for insert to authenticated
  with check (user_id = auth.uid() and public.is_active());
create policy reactions_delete on public.post_reactions for delete to authenticated
  using (user_id = auth.uid());

-- Signalements : création via create_report() ; lecture par l'auteur et l'équipe
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_moderator());

-- Avis de modération
create policy notices_select on public.member_notices for select to authenticated
  using (user_id = auth.uid() or public.is_moderator());

-- Notes internes et journal : équipe uniquement
create policy moderator_notes_select on public.moderator_notes for select to authenticated
  using (public.is_moderator());
create policy moderation_log_select on public.moderation_log for select to authenticated
  using (public.is_moderator());

-- Abonnements push
create policy push_select on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());
create policy push_insert on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid());
create policy push_update on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy push_delete on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Droits : rien pour les visiteurs non connectés
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on public.member_cards from anon;
grant select on public.member_cards to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Fonctions internes : jamais appelables directement
revoke execute on function public.log_moderation(text, uuid, text, uuid, text) from authenticated;
revoke execute on function public.notify_member(uuid, text, text) from authenticated;
revoke execute on function public.purge_retention() from authenticated;
revoke execute on function public.profiles_guard() from authenticated;
revoke execute on function public.photos_guard() from authenticated;
revoke execute on function public.likes_before() from authenticated;
revoke execute on function public.likes_after() from authenticated;
revoke execute on function public.messages_before() from authenticated;
revoke execute on function public.messages_after() from authenticated;
revoke execute on function public.blocks_after() from authenticated;
revoke execute on function public.partner_links_guard() from authenticated;
revoke execute on function public.content_guard() from authenticated;

alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------
-- Stockage : trois espaces privés, servis par liens signés temporaires
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('verifications', 'verifications', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('community', 'community', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "photos: envoi dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: lecture" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_moderator()
      or exists (
        select 1 from public.photos ph
        where ph.path = storage.objects.name and ph.status = 'approved'
          and public.is_active() and public.is_active(ph.user_id)
          and not public.is_blocked_between(auth.uid(), ph.user_id)
      )
    )
  );
create policy "photos: suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator()));

create policy "verifications: envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'verifications' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "verifications: lecture" on storage.objects for select to authenticated
  using (bucket_id = 'verifications' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator()));
create policy "verifications: suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'verifications' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator()));

create policy "community: envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
create policy "community: lecture" on storage.objects for select to authenticated
  using (bucket_id = 'community' and (public.is_active() or public.is_moderator()));
create policy "community: suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'community' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator()));

-- ---------------------------------------------------------------------
-- Temps réel : messages et matchs
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages, public.matches;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Groupes de départ
-- ---------------------------------------------------------------------
insert into public.groups (slug, name, description, kind) values
  ('debuter', 'Débuter en polyamour', 'Questions, doutes et premiers pas : ici, aucune question n''est bête.', 'theme'),
  ('jalousie-compersion', 'Jalousie et compersion', 'Parler de ses émotions, les comprendre et les traverser.', 'theme'),
  ('communication-accords', 'Communication et accords', 'Négocier, poser ses limites, faire évoluer ses accords.', 'theme'),
  ('parentalite', 'Parentalité poly', 'Enfants, familles recomposées et organisation du quotidien.', 'theme'),
  ('anarchie-relationnelle', 'Anarchie relationnelle', 'Des relations sans hiérarchie imposée.', 'theme'),
  ('lgbtqia', 'Poly et LGBTQIA+', 'Un espace pour les personnes queer, trans et non binaires.', 'theme'),
  ('lectures', 'Livres, podcasts et ressources', 'Partager ce qui nous aide à penser nos relations.', 'theme'),
  ('ile-de-france', 'Paris et Île-de-France', 'Échanges et rencontres conviviales en Île-de-France.', 'region'),
  ('auvergne-rhone-alpes', 'Lyon et Auvergne-Rhône-Alpes', 'Échanges et rencontres conviviales en AURA.', 'region'),
  ('sud-est', 'Sud-Est et Méditerranée', 'Marseille, Nice, Montpellier et alentours.', 'region'),
  ('sud-ouest', 'Sud-Ouest', 'Bordeaux, Toulouse et alentours.', 'region'),
  ('grand-ouest', 'Grand Ouest', 'Nantes, Rennes, Bretagne et Normandie.', 'region'),
  ('nord-est', 'Nord et Est', 'Lille, Strasbourg, Nancy et alentours.', 'region'),
  ('belgique', 'Belgique', 'Bruxelles, Wallonie et toute la Belgique francophone.', 'region'),
  ('suisse-romande', 'Suisse romande', 'Genève, Lausanne et toute la Romandie.', 'region'),
  ('quebec', 'Québec', 'Montréal, Québec et toute la francophonie canadienne.', 'region')
on conflict (slug) do nothing;
