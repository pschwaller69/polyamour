-- =====================================================================
-- Polyamour : schéma de base (tables, index)
-- À exécuter dans un projet Supabase hébergé dans l'Union européenne.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,

  -- Identité affichée (minimisation : pas de nom de famille, pas de téléphone)
  display_name text not null check (char_length(display_name) between 2 and 30),
  birthdate date not null,
  gender text not null check (gender in ('femme', 'homme', 'non_binaire', 'genderfluid', 'agenre', 'autre')),
  orientation text check (orientation in ('hetero', 'bi', 'pan', 'gay', 'lesbienne', 'queer', 'ace', 'en_questionnement', 'autre')),
  pronouns text check (char_length(pronouns) <= 20),
  bio text not null default '' check (char_length(bio) <= 2000),

  -- Localisation approximative : centre de la ville uniquement
  city text not null check (char_length(city) between 1 and 80),
  country text not null default 'FR' check (country in ('FR', 'BE', 'CH', 'CA', 'LU', 'MC', 'AUTRE')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),

  -- Questionnaire d'intentions
  looking_for text[] not null default '{}'
    check (looking_for <@ array['relation_durable', 'relation_secondaire', 'amitie', 'communaute']),
  relationship_status text not null default 'solo' check (relationship_status in ('solo', 'en_relation')),
  partners_count smallint not null default 0 check (partners_count between 0 and 20),
  partners_informed text not null default 'sans_objet' check (partners_informed in ('oui', 'non', 'sans_objet')),
  relationship_style text[] not null default '{}'
    check (relationship_style <@ array['hierarchique', 'non_hierarchique', 'anarchie_relationnelle', 'solo_poly', 'kitchen_table', 'parallele', 'en_decouverte']),
  experience text not null default 'debut' check (experience in ('curieux', 'debut', 'quelques_annees', 'experimente')),
  scenario_answer text not null default '' check (char_length(scenario_answer) <= 1000),
  motivation text not null default '' check (char_length(motivation) <= 3000),
  boundaries text not null default '' check (char_length(boundaries) <= 1000),

  -- Consentements (RGPD art. 9 : consentement explicite, séparé des CGU)
  charter_accepted_at timestamptz,
  sensitive_data_consent_at timestamptz,
  terms_accepted_at timestamptz,

  -- Modération
  status text not null default 'draft'
    check (status in ('draft', 'pending', 'needs_info', 'active', 'suspended', 'banned', 'refused')),
  suspended_until timestamptz,
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  verified boolean not null default false,
  review_flags text[] not null default '{}',
  auto_flagged_at timestamptz,
  moderator_message text,
  submitted_at timestamptz,
  activated_at timestamptz,

  -- Préférences
  match_enabled boolean not null default true,
  hidden boolean not null default false,
  pref_min_age smallint not null default 18 check (pref_min_age between 18 and 99),
  pref_max_age smallint not null default 99 check (pref_max_age between 18 and 99),
  pref_distance_km smallint not null default 50 check (pref_distance_km between 5 and 200),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index profiles_status_idx on public.profiles (status);
create index profiles_geo_idx on public.profiles (lat, lng) where status = 'active';

-- ---------------------------------------------------------------------
-- Photos de profil (validées une à une par la modération)
-- ---------------------------------------------------------------------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  path text not null unique,
  position smallint not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index photos_user_idx on public.photos (user_id, position);
create index photos_pending_idx on public.photos (created_at) where status = 'pending';

-- ---------------------------------------------------------------------
-- Selfies de vérification (jamais publiés, supprimés après décision)
-- ---------------------------------------------------------------------
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  gesture text not null,
  path text,
  status text not null default 'awaiting_photo' check (status in ('awaiting_photo', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);
create index verification_pending_idx on public.verification_requests (submitted_at) where status = 'pending';

-- ---------------------------------------------------------------------
-- Match : likes, « passer », matchs, messages
-- ---------------------------------------------------------------------
create table public.likes (
  liker_id uuid not null references public.profiles (id) on delete cascade,
  liked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (liker_id, liked_id),
  check (liker_id <> liked_id)
);
create index likes_liked_idx on public.likes (liked_id);

create table public.passes (
  passer_id uuid not null references public.profiles (id) on delete cascade,
  passed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (passer_id, passed_id),
  check (passer_id <> passed_id)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index matches_b_idx on public.matches (user_b);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_match_idx on public.messages (match_id, created_at);

-- ---------------------------------------------------------------------
-- Liens entre partenaires (accord des deux côtés)
-- ---------------------------------------------------------------------
create table public.partner_links (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  partner_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default 'partenaire'
    check (label in ('partenaire', 'partenaire_principal', 'nesting', 'amoureux', 'compagnon', 'metamour', 'ami_proche')),
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester_id <> partner_id)
);
create unique index partner_links_pair_idx
  on public.partner_links (least(requester_id, partner_id), greatest(requester_id, partner_id));

-- ---------------------------------------------------------------------
-- Blocages
-- ---------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- ---------------------------------------------------------------------
-- Communauté : groupes, publications, commentaires, réactions
-- ---------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  kind text not null default 'theme' check (kind in ('theme', 'region')),
  created_by uuid references public.profiles (id) on delete set null,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  image_path text,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  removed boolean not null default false,
  removed_reason text,
  auto_hidden boolean not null default false
);
create index posts_feed_idx on public.posts (created_at desc) where not removed and not auto_hidden;
create index posts_group_idx on public.posts (group_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  removed boolean not null default false,
  removed_reason text,
  auto_hidden boolean not null default false
);
create index comments_post_idx on public.comments (post_id, created_at);

create table public.post_reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ---------------------------------------------------------------------
-- Signalements et modération
-- ---------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type text not null check (target_type in ('profile', 'photo', 'message', 'post', 'comment')),
  target_id uuid not null,
  target_user_id uuid references public.profiles (id) on delete set null,
  reason text not null check (reason in (
    'sexe_uniquement', 'contenu_explicite', 'harcelement', 'insistance', 'faux_profil',
    'tromperie', 'mineur', 'menace', 'haine', 'arnaque', 'spam', 'autre')),
  details text not null default '' check (char_length(details) <= 2000),
  severity smallint not null default 1,
  snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution text,
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open_idx on public.reports (severity desc, created_at) where status = 'open';
create index reports_target_user_idx on public.reports (target_user_id);

-- Décisions motivées envoyées au membre (DSA), avec possibilité de contester
create table public.member_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in (
    'validation', 'complement', 'refus', 'avertissement', 'suspension', 'bannissement',
    'contenu_retire', 'photo_refusee', 'verification', 'recours')),
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  appeal text,
  appeal_at timestamptz,
  appeal_status text check (appeal_status in ('pending', 'accepted', 'rejected')),
  appeal_answer text
);
create index member_notices_user_idx on public.member_notices (user_id, created_at desc);
create index member_notices_appeal_idx on public.member_notices (appeal_at) where appeal_status = 'pending';

create table public.moderator_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  note text not null check (char_length(note) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index moderator_notes_user_idx on public.moderator_notes (user_id, created_at desc);

create table public.moderation_log (
  id bigint generated always as identity primary key,
  moderator_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_user_id uuid references public.profiles (id) on delete set null,
  target_type text,
  target_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index moderation_log_user_idx on public.moderation_log (target_user_id, created_at desc);
create index moderation_log_date_idx on public.moderation_log (created_at desc);

-- ---------------------------------------------------------------------
-- Notifications push (Web Push)
-- ---------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
