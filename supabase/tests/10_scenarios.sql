-- Scénarios de bout en bout sur la base (à lancer après le bouchon et les migrations).
-- Usage : voir supabase/tests/run.sh
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;

create schema if not exists t;
grant usage on schema t to authenticated, anon;

-- Se mettre dans la peau d'un membre connecté
create or replace function t.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false);
  execute 'set role authenticated';
end $$;
grant execute on function t.as_user(uuid) to authenticated, anon;

create or replace function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'ÉCHEC : %', label; end if;
  raise notice 'ok  %', label;
end $$;
grant execute on function t.ok(boolean, text) to authenticated;

-- Doit échouer
create or replace function t.fails(sql text, label text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'ok  % (refusé : %)', label, sqlerrm;
    return;
  end;
  raise exception 'ÉCHEC : % aurait dû être refusé', label;
end $$;
grant execute on function t.fails(text, text) to authenticated, anon;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.fr'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.fr'),
  ('00000000-0000-0000-0000-00000000000c', 'chloe@test.fr'),
  ('00000000-0000-0000-0000-00000000000d', 'dan@test.fr'),
  ('00000000-0000-0000-0000-0000000000ee', 'mod@test.fr'),
  ('00000000-0000-0000-0000-0000000000ff', 'mineur@test.fr');

set client_min_messages = notice;

-- ------------------------------------------------------------------ inscription
select t.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng, status, role, verified, looking_for,
                             charter_accepted_at, sensitive_data_consent_at, terms_accepted_at)
values ('00000000-0000-0000-0000-00000000000a', 'Alice', '1990-05-01', 'femme', 'Lyon', 45.76, 4.84, 'active', 'admin', true,
        array['relation_durable'], now(), now(), now());
select t.ok((select status = 'draft' and role = 'member' and not verified from public.profiles where id = auth.uid()),
            'un membre ne peut pas se créer actif, admin ou vérifié');

select t.fails($$ insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng)
                  values ('00000000-0000-0000-0000-00000000000b', 'Usurpe', '1990-01-01', 'homme', 'Lyon', 45.7, 4.8) $$,
               'créer le profil de quelqu''un d''autre');

select t.fails($$ update public.profiles set status = 'pending' where id = auth.uid() $$, 'soumettre sans photo ni motivation');

insert into public.photos (user_id, path) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a/1.jpg');
select t.fails($$ insert into public.photos (user_id, path) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b/x.jpg') $$,
               'photo dans le dossier d''un autre');

update public.profiles set
  motivation = repeat('Je vis le polyamour depuis plusieurs années avec honnêteté et communication. ', 3),
  scenario_answer = 'Je respecte sa décision, je le remercie de sa franchise et je ne relance pas.',
  relationship_status = 'en_relation', partners_count = 1, partners_informed = 'non'
where id = auth.uid();
select t.fails($$ update public.profiles set status = 'pending' where id = auth.uid() $$, 'en relation sans que les partenaires soient au courant');
update public.profiles set partners_informed = 'oui', status = 'pending' where id = auth.uid();
select t.ok((select status = 'pending' and submitted_at is not null from public.profiles where id = auth.uid()), 'dossier soumis');
update public.profiles set status = 'active' where id = auth.uid();
select t.ok((select status = 'pending' from public.profiles where id = auth.uid()), 'impossible de s''auto-valider');
select t.ok((select count(*) = 0 from public.member_cards), 'un profil en attente ne voit aucun membre');
select t.fails($$ select public.mod_review_profile('00000000-0000-0000-0000-00000000000b', 'approve') $$, 'un membre n''accède pas aux fonctions de modération');
select t.fails($$ select public.notify_member(auth.uid(), 'validation', 'x') $$, 'fonction interne non appelable');
reset role;

-- Mineur
select t.as_user('00000000-0000-0000-0000-0000000000ff');
select t.fails($$ insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng)
                  values ('00000000-0000-0000-0000-0000000000ff', 'Ado', current_date - interval '16 years', 'homme', 'Paris', 48.85, 2.35) $$,
               'inscription d''un mineur');
reset role;

-- Bob (signaux sexuels), Chloé (Villeurbanne), Dan (Paris)
select t.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng, looking_for, bio,
                             charter_accepted_at, sensitive_data_consent_at, terms_accepted_at, motivation, scenario_answer)
values ('00000000-0000-0000-0000-00000000000b', 'Bob', '1985-02-02', 'homme', 'Lyon', 45.75, 4.85, array['relation_secondaire'],
        'Dispo pour plan cul, ajoute moi sur snap', now(), now(), now(),
        repeat('Je découvre le polyamour et je veux construire des liens sincères et respectueux. ', 3),
        'Je respecte son choix et je passe à autre chose sans insister.');
insert into public.photos (user_id, path) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b/1.jpg');
update public.profiles set status = 'pending' where id = auth.uid();
select t.ok((select review_flags @> array['mots_sexuels', 'contact_externe'] from public.profiles where id = auth.uid()),
            'signaux automatiques détectés');
reset role;

select t.as_user('00000000-0000-0000-0000-00000000000c');
insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng, looking_for,
                             charter_accepted_at, sensitive_data_consent_at, terms_accepted_at, motivation, scenario_answer)
values ('00000000-0000-0000-0000-00000000000c', 'Chloé', '1995-03-03', 'non_binaire', 'Villeurbanne', 45.77, 4.88, array['amitie', 'relation_durable'],
        now(), now(), now(), repeat('Anarchiste relationnelle, je cherche des liens profonds, honnêtes et sans hiérarchie. ', 3),
        'Je lui dis merci pour sa franchise et je respecte sa limite.');
insert into public.photos (user_id, path) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c/1.jpg');
update public.profiles set status = 'pending' where id = auth.uid();
reset role;

select t.as_user('00000000-0000-0000-0000-00000000000d');
insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng, looking_for,
                             charter_accepted_at, sensitive_data_consent_at, terms_accepted_at, motivation, scenario_answer)
values ('00000000-0000-0000-0000-00000000000d', 'Dan', '1970-03-03', 'homme', 'Paris', 48.85, 2.35, array['relation_durable'],
        now(), now(), now(), repeat('Polyamoureux depuis vingt ans, je cherche des relations durables et honnêtes. ', 3),
        'Je respecte et je le remercie sincèrement.');
insert into public.photos (user_id, path) values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d/1.jpg');
update public.profiles set status = 'pending' where id = auth.uid();
reset role;

-- Premier admin, nommé directement en SQL (comme expliqué dans le README)
insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng, status, role, activated_at)
values ('00000000-0000-0000-0000-0000000000ee', 'Modé', '1980-01-01', 'autre', 'Lyon', 45.76, 4.84, 'active', 'admin', now());

-- ------------------------------------------------------------------ modération des inscriptions
select t.as_user('00000000-0000-0000-0000-0000000000ee');
select t.ok((public.mod_queue_counts() ->> 'profiles')::int = 4, 'file : 4 profils à valider');
select public.mod_review_profile('00000000-0000-0000-0000-00000000000a', 'approve');
select public.mod_review_profile('00000000-0000-0000-0000-00000000000b', 'needs_info', 'Ta présentation évoque des plans cul : relis la charte.');
select public.mod_review_profile('00000000-0000-0000-0000-00000000000c', 'approve');
select public.mod_review_profile('00000000-0000-0000-0000-00000000000d', 'approve');
select t.fails($$ select public.mod_review_profile('00000000-0000-0000-0000-00000000000b', 'refuse', '') $$, 'refus non motivé');
select t.ok((select count(*) = 3 from public.moderation_log where action = 'profil_approve'), 'décisions journalisées');
reset role;

select t.as_user('00000000-0000-0000-0000-00000000000b');
select t.ok((select status = 'needs_info' and moderator_message like '%charte%' from public.profiles where id = auth.uid()), 'complément demandé visible');
select t.ok((select count(*) = 1 from public.member_notices where kind = 'complement'), 'avis de complément reçu');
update public.profiles set bio = 'Je cherche une relation secondaire tendre et honnête.', status = 'pending' where id = auth.uid();
select t.ok((select status = 'pending' from public.profiles where id = auth.uid()), 'nouvelle soumission après complément');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000ee');
select public.mod_review_profile('00000000-0000-0000-0000-00000000000b', 'approve');
reset role;

-- ------------------------------------------------------------------ découverte
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 2 from public.discover(200, 18, 99)), 'Alice voit Bob et Chloé (Modé n''a pas de photo, Dan est loin)');
select t.ok((select count(*) = 0 from public.discover(200, 18, 99) where display_name = 'Dan'), 'Dan (Paris, ~390 km) est exclu');
select t.ok((select count(*) = 1 from public.discover(200, 25, 35)), 'filtre d''âge 25-35 : seulement Chloé');
select t.ok((select count(*) = 1 from public.discover(200, 18, 99, array['amitie'])), 'filtre d''intention : amitié');
select t.ok((select bool_and(distance_km % 5 = 0 and distance_km >= 5) from public.discover(200, 18, 99)), 'distances arrondies à 5 km');
select t.ok((select count(*) = 0 from public.profiles where id <> auth.uid()), 'la table profiles des autres reste invisible');
select t.ok((select count(*) = 5 from public.member_cards), 'cartes publiques visibles une fois actif');
select t.ok(not exists (select 1 from information_schema.columns where table_name = 'member_cards' and column_name in ('birthdate', 'lat', 'lng')),
            'les cartes n''exposent ni date de naissance ni coordonnées');

-- ------------------------------------------------------------------ likes, match, messages
insert into public.likes (liker_id, liked_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000b');
select t.ok((select count(*) = 0 from public.matches), 'pas de match sans réciprocité');
select t.fails($$ insert into public.likes (liker_id, liked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000b') $$,
               'liker au nom de quelqu''un d''autre');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.likes (liker_id, liked_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 1 from public.list_matches()), 'like réciproque : match créé');
insert into public.messages (match_id, sender_id, body)
  select match_id, auth.uid(), 'Bonjour Alice, ravi de ce match !' from public.list_matches();
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select unread = 1 from public.list_matches()), 'message non lu');
select public.mark_match_read((select match_id from public.list_matches()));
select t.ok((select unread = 0 from public.list_matches()), 'message marqué comme lu');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000c');
select t.ok((select count(*) = 0 from public.messages), 'Chloé ne lit pas les messages des autres');
select t.fails($$ insert into public.messages (match_id, sender_id, body) select id, auth.uid(), 'intrusion' from public.matches $$ || ' union all select ''00000000-0000-0000-0000-000000000000''::uuid, auth.uid(), ''x'' limit 1',
               'écrire dans une conversation sans match');
reset role;

-- ------------------------------------------------------------------ photos et stockage
insert into storage.objects (bucket_id, name) values
  ('photos', '00000000-0000-0000-0000-00000000000a/1.jpg'),
  ('photos', '00000000-0000-0000-0000-00000000000a/2.jpg'),
  ('verifications', '00000000-0000-0000-0000-00000000000a/selfie.jpg');
select t.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.photos (user_id, path) values (auth.uid(), '00000000-0000-0000-0000-00000000000a/2.jpg');
update public.photos set status = 'approved' where path like '%/2.jpg';
select t.ok((select status = 'pending' from public.photos where path like '%a/2.jpg'), 'un membre ne valide pas sa propre photo');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000c');
select t.ok((select count(*) = 1 from storage.objects where bucket_id = 'photos' and name like '00000000-0000-0000-0000-00000000000a/%'),
            'seule la photo validée d''Alice est lisible');
select t.ok((select count(*) = 0 from storage.objects where bucket_id = 'verifications'), 'les selfies ne sont pas lisibles par les membres');
reset role;

-- ------------------------------------------------------------------ partenaires
select t.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.partner_links (requester_id, partner_id, label, status) values (auth.uid(), '00000000-0000-0000-0000-00000000000c', 'partenaire', 'accepted');
select t.ok((select status = 'pending' from public.partner_links), 'un lien démarre en attente');
update public.partner_links set status = 'accepted';
select t.ok((select status = 'pending' from public.partner_links), 'la personne qui invite ne peut pas accepter à la place de l''autre');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000c');
update public.partner_links set status = 'accepted';
select t.ok((select status = 'accepted' and accepted_at is not null from public.partner_links), 'lien accepté par la partenaire');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000d');
select t.ok((select count(*) = 1 from public.partner_links), 'lien accepté visible par les membres');
reset role;

-- ------------------------------------------------------------------ communauté et signalements
select t.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.posts (author_id, body, group_id) select auth.uid(), 'Comment gérez-vous les agendas partagés ?', id from public.groups where slug = 'debuter';
update public.posts set removed = true, author_id = '00000000-0000-0000-0000-00000000000b', body = 'Comment gérez-vous les agendas partagés ? (modifié)';
select t.ok((select bool_and(not removed and author_id = auth.uid() and edited_at is not null) from public.posts), 'l''auteur modifie le texte mais ni l''auteur ni le retrait');
select t.ok((select count(*) = 1 from public.feed()), 'publication visible dans le fil');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.comments (post_id, author_id, body) select id, auth.uid(), 'On utilise un agenda partagé !' from public.posts;
insert into public.post_reactions (post_id, user_id) select id, auth.uid() from public.posts;
select t.ok((select comments = 1 and reactions = 1 and my_reaction from public.feed()), 'commentaire et réaction comptés');
select public.create_report('post', (select id from public.posts), 'spam', 'test');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000c');
select public.create_report('post', (select id from public.posts), 'spam');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000d');
select public.create_report('post', (select id from public.posts), 'spam');
select t.ok((select count(*) = 0 from public.feed()), 'masquée automatiquement après 3 signalements');
select t.fails($$ select public.create_report('profile', auth.uid(), 'spam') $$, 'se signaler soi-même');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000a');
select public.create_report('profile', '00000000-0000-0000-0000-00000000000b', 'insistance', 'Il insiste après mon refus');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000ee');
select t.ok((select jsonb_array_length(snapshot -> 'conversation') = 1 from public.reports where target_type = 'profile'),
            'le signalement de profil joint la conversation');
select public.mod_resolve_report(r.id, 'dismissed', 'pas de spam') from public.reports r where r.target_type = 'post';
select t.ok((select not auto_hidden from public.posts), 'classement sans suite : publication remise en ligne');

-- Sanction et recours
select public.mod_sanction('00000000-0000-0000-0000-00000000000b', 'suspension', 'Insistance après un refus.', 7,
                           (select id from public.reports where target_type = 'profile'));
select t.ok((select status = 'resolved' from public.reports where target_type = 'profile'), 'signalement clos par la sanction');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000b');
select t.ok(not public.is_active(), 'membre suspendu inactif');
select t.fails($$ insert into public.posts (author_id, body) values (auth.uid(), 'coucou') $$, 'un membre suspendu ne publie pas');
select t.fails($$ select * from public.discover() $$, 'un membre suspendu ne découvre pas');
select public.appeal_notice((select id from public.member_notices where kind = 'suspension'), 'Je conteste : c''était un malentendu, je m''en excuse.');
select t.fails($$ select public.appeal_notice((select id from public.member_notices where kind = 'suspension'), 'Encore une fois je conteste') $$, 'un seul recours par décision');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000ee');
select t.ok((public.mod_queue_counts() ->> 'appeals')::int = 1, 'recours dans la file');
select public.mod_answer_appeal((select id from public.member_notices where kind = 'suspension'), true, 'Excuses acceptées.');
select t.ok((select status = 'active' from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), 'recours accepté : membre réactivé');
select t.ok((public.mod_member_file('00000000-0000-0000-0000-00000000000b') -> 'log') is not null, 'dossier membre consultable');
reset role;

-- ------------------------------------------------------------------ blocage
select t.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from public.list_matches()), 'le blocage supprime le match');
reset role;
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((select count(*) = 0 from public.member_cards where id = '00000000-0000-0000-0000-00000000000b'), 'membre bloqué invisible');
select t.ok((select count(*) = 0 from public.discover(200) where id = '00000000-0000-0000-0000-00000000000b'), 'membre bloqué absent de la découverte');
select t.fails($$ insert into public.likes (liker_id, liked_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000b') $$, 'liker une personne qui m''a bloqué·e');
reset role;

-- ------------------------------------------------------------------ vérification par selfie
select t.as_user('00000000-0000-0000-0000-00000000000c');
select public.submit_verification((public.request_verification()).id, '00000000-0000-0000-0000-00000000000c/selfie.jpg');
reset role;
select t.as_user('00000000-0000-0000-0000-0000000000ee');
select t.ok(public.mod_review_verification((select id from public.verification_requests), true) like '%selfie.jpg', 'vérification validée, fichier à supprimer renvoyé');
reset role;
select t.ok((select verified from public.profiles where id = '00000000-0000-0000-0000-00000000000c'), 'badge vérifié attribué');

-- ------------------------------------------------------------------ limites de la période d'essai
select t.as_user('00000000-0000-0000-0000-00000000000d');
update public.profiles set lat = 45.76, lng = 4.84 where id = auth.uid();
reset role;
do $$
declare i int;
begin
  for i in 1..20 loop
    insert into auth.users (id) values (('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid);
    insert into public.profiles (id, display_name, birthdate, gender, city, lat, lng, status, activated_at)
      values (('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'Membre' || i, '1990-01-01', 'femme', 'Lyon', 45.76, 4.84, 'active', now());
  end loop;
end $$;
select t.as_user('00000000-0000-0000-0000-00000000000d');
insert into public.likes (liker_id, liked_id) select auth.uid(), ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, 20) i;
select t.fails($$ insert into public.likes (liker_id, liked_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000c') $$, '21e like en 24 h refusé pendant l''essai');
reset role;

-- ------------------------------------------------------------------ RGPD
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.ok((public.export_my_data() -> 'profil' ->> 'display_name') = 'Alice', 'export des données');
select public.delete_my_account();
reset role;
select t.ok(not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'suppression du compte en cascade');
select t.ok(not exists (select 1 from public.posts where author_id = '00000000-0000-0000-0000-00000000000a'), 'publications supprimées avec le compte');

select t.as_user(null);
set role anon;
select t.fails($$ select * from public.member_cards $$, 'visiteur non connecté sans accès');
reset role;

\echo 'Tous les scénarios sont passés.'
