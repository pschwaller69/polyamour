/**
 * Schéma MySQL / MariaDB de Polyamour.
 * Les migrations sont appliquées automatiquement au démarrage de l'application
 * (voir migrate.ts) : il n'y a rien à exécuter à la main sur o2switch.
 * Ne jamais modifier une migration déjà en production : en ajouter une nouvelle.
 */
export const MIGRATIONS: { id: string; sql: string[] }[] = [
  {
    id: '001_init',
    sql: [
      `CREATE TABLE users (
        id CHAR(36) NOT NULL PRIMARY KEY,
        email VARCHAR(254) NOT NULL,
        password_hash VARCHAR(255) NULL,
        email_verified_at DATETIME(3) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        last_login_at DATETIME(3) NULL,
        UNIQUE KEY users_email (email)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE sessions (
        token_hash CHAR(64) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        expires_at DATETIME(3) NOT NULL,
        KEY sessions_user (user_id),
        CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE auth_tokens (
        token_hash CHAR(64) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        kind VARCHAR(16) NOT NULL,
        expires_at DATETIME(3) NOT NULL,
        used_at DATETIME(3) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY auth_tokens_user (user_id),
        CONSTRAINT auth_tokens_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE rate_events (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        rkey VARCHAR(200) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY rate_events_key (rkey, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE profiles (
        id CHAR(36) NOT NULL PRIMARY KEY,
        display_name VARCHAR(30) NOT NULL,
        birthdate DATE NOT NULL,
        gender VARCHAR(20) NOT NULL,
        orientation VARCHAR(30) NULL,
        pronouns VARCHAR(20) NULL,
        bio TEXT NOT NULL,
        boundaries TEXT NOT NULL,
        city VARCHAR(80) NOT NULL,
        country VARCHAR(8) NOT NULL DEFAULT 'FR',
        lat DOUBLE NOT NULL,
        lng DOUBLE NOT NULL,
        looking_for TEXT NOT NULL,
        relationship_status VARCHAR(16) NOT NULL DEFAULT 'solo',
        partners_count SMALLINT NOT NULL DEFAULT 0,
        partners_informed VARCHAR(16) NOT NULL DEFAULT 'sans_objet',
        relationship_style TEXT NOT NULL,
        experience VARCHAR(20) NOT NULL DEFAULT 'debut',
        scenario_answer TEXT NOT NULL,
        motivation TEXT NOT NULL,
        charter_accepted_at DATETIME(3) NULL,
        sensitive_data_consent_at DATETIME(3) NULL,
        terms_accepted_at DATETIME(3) NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'draft',
        suspended_until DATETIME(3) NULL,
        role VARCHAR(16) NOT NULL DEFAULT 'member',
        verified TINYINT(1) NOT NULL DEFAULT 0,
        review_flags TEXT NOT NULL,
        auto_flagged_at DATETIME(3) NULL,
        moderator_message TEXT NULL,
        submitted_at DATETIME(3) NULL,
        activated_at DATETIME(3) NULL,
        match_enabled TINYINT(1) NOT NULL DEFAULT 1,
        hidden TINYINT(1) NOT NULL DEFAULT 0,
        pref_min_age SMALLINT NOT NULL DEFAULT 18,
        pref_max_age SMALLINT NOT NULL DEFAULT 99,
        pref_distance_km SMALLINT NOT NULL DEFAULT 50,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        last_seen_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY profiles_status (status),
        KEY profiles_geo (status, lat, lng),
        CONSTRAINT profiles_user_fk FOREIGN KEY (id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE photos (
        id CHAR(36) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        path VARCHAR(200) NOT NULL,
        position SMALLINT NOT NULL DEFAULT 0,
        status VARCHAR(16) NOT NULL DEFAULT 'pending',
        rejection_reason TEXT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        reviewed_at DATETIME(3) NULL,
        UNIQUE KEY photos_path (path),
        KEY photos_user (user_id, position),
        KEY photos_status (status, created_at),
        CONSTRAINT photos_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE verification_requests (
        id CHAR(36) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        gesture VARCHAR(120) NOT NULL,
        path VARCHAR(200) NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'awaiting_photo',
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        submitted_at DATETIME(3) NULL,
        decided_at DATETIME(3) NULL,
        decided_by CHAR(36) NULL,
        KEY verification_user (user_id),
        KEY verification_status (status, submitted_at),
        CONSTRAINT verification_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE likes (
        liker_id CHAR(36) NOT NULL,
        liked_id CHAR(36) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (liker_id, liked_id),
        KEY likes_liked (liked_id),
        KEY likes_recent (liker_id, created_at),
        CONSTRAINT likes_liker_fk FOREIGN KEY (liker_id) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT likes_liked_fk FOREIGN KEY (liked_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE passes (
        passer_id CHAR(36) NOT NULL,
        passed_id CHAR(36) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (passer_id, passed_id),
        CONSTRAINT passes_passer_fk FOREIGN KEY (passer_id) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT passes_passed_fk FOREIGN KEY (passed_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE matches (
        id CHAR(36) NOT NULL PRIMARY KEY,
        user_a CHAR(36) NOT NULL,
        user_b CHAR(36) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        last_message_at DATETIME(3) NULL,
        UNIQUE KEY matches_pair (user_a, user_b),
        KEY matches_b (user_b),
        CONSTRAINT matches_a_fk FOREIGN KEY (user_a) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT matches_b_fk FOREIGN KEY (user_b) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE messages (
        id CHAR(36) NOT NULL PRIMARY KEY,
        match_id CHAR(36) NOT NULL,
        sender_id CHAR(36) NOT NULL,
        body TEXT NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        read_at DATETIME(3) NULL,
        KEY messages_match (match_id, created_at),
        KEY messages_sender (sender_id, created_at),
        CONSTRAINT messages_match_fk FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
        CONSTRAINT messages_sender_fk FOREIGN KEY (sender_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE partner_links (
        id CHAR(36) NOT NULL PRIMARY KEY,
        requester_id CHAR(36) NOT NULL,
        partner_id CHAR(36) NOT NULL,
        pair_key CHAR(73) NOT NULL,
        label VARCHAR(30) NOT NULL DEFAULT 'partenaire',
        status VARCHAR(16) NOT NULL DEFAULT 'pending',
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        accepted_at DATETIME(3) NULL,
        UNIQUE KEY partner_links_pair (pair_key),
        KEY partner_links_partner (partner_id),
        CONSTRAINT partner_links_req_fk FOREIGN KEY (requester_id) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT partner_links_par_fk FOREIGN KEY (partner_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE blocks (
        blocker_id CHAR(36) NOT NULL,
        blocked_id CHAR(36) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (blocker_id, blocked_id),
        KEY blocks_blocked (blocked_id),
        CONSTRAINT blocks_blocker_fk FOREIGN KEY (blocker_id) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT blocks_blocked_fk FOREIGN KEY (blocked_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE community_groups (
        id CHAR(36) NOT NULL PRIMARY KEY,
        slug VARCHAR(60) NOT NULL,
        name VARCHAR(80) NOT NULL,
        description TEXT NOT NULL,
        kind VARCHAR(16) NOT NULL DEFAULT 'theme',
        archived TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        UNIQUE KEY community_groups_slug (slug)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE group_members (
        group_id CHAR(36) NOT NULL,
        user_id CHAR(36) NOT NULL,
        joined_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (group_id, user_id),
        KEY group_members_user (user_id),
        CONSTRAINT group_members_group_fk FOREIGN KEY (group_id) REFERENCES community_groups (id) ON DELETE CASCADE,
        CONSTRAINT group_members_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE posts (
        id CHAR(36) NOT NULL PRIMARY KEY,
        author_id CHAR(36) NOT NULL,
        group_id CHAR(36) NULL,
        body TEXT NOT NULL,
        image_path VARCHAR(200) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        edited_at DATETIME(3) NULL,
        removed TINYINT(1) NOT NULL DEFAULT 0,
        removed_reason TEXT NULL,
        auto_hidden TINYINT(1) NOT NULL DEFAULT 0,
        KEY posts_feed (created_at),
        KEY posts_group (group_id, created_at),
        KEY posts_author (author_id),
        CONSTRAINT posts_author_fk FOREIGN KEY (author_id) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT posts_group_fk FOREIGN KEY (group_id) REFERENCES community_groups (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE comments (
        id CHAR(36) NOT NULL PRIMARY KEY,
        post_id CHAR(36) NOT NULL,
        author_id CHAR(36) NOT NULL,
        body TEXT NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        removed TINYINT(1) NOT NULL DEFAULT 0,
        removed_reason TEXT NULL,
        auto_hidden TINYINT(1) NOT NULL DEFAULT 0,
        KEY comments_post (post_id, created_at),
        CONSTRAINT comments_post_fk FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
        CONSTRAINT comments_author_fk FOREIGN KEY (author_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE post_reactions (
        post_id CHAR(36) NOT NULL,
        user_id CHAR(36) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (post_id, user_id),
        CONSTRAINT post_reactions_post_fk FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
        CONSTRAINT post_reactions_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE reports (
        id CHAR(36) NOT NULL PRIMARY KEY,
        reporter_id CHAR(36) NULL,
        target_type VARCHAR(16) NOT NULL,
        target_id CHAR(36) NOT NULL,
        target_user_id CHAR(36) NULL,
        reason VARCHAR(30) NOT NULL,
        details TEXT NOT NULL,
        severity SMALLINT NOT NULL DEFAULT 1,
        snapshot LONGTEXT NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'open',
        resolution TEXT NULL,
        handled_by CHAR(36) NULL,
        handled_at DATETIME(3) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY reports_open (status, severity, created_at),
        KEY reports_target (target_type, target_id),
        KEY reports_target_user (target_user_id),
        KEY reports_reporter (reporter_id, created_at),
        CONSTRAINT reports_reporter_fk FOREIGN KEY (reporter_id) REFERENCES profiles (id) ON DELETE SET NULL,
        CONSTRAINT reports_target_user_fk FOREIGN KEY (target_user_id) REFERENCES profiles (id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE member_notices (
        id CHAR(36) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        kind VARCHAR(20) NOT NULL,
        message TEXT NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        read_at DATETIME(3) NULL,
        appeal TEXT NULL,
        appeal_at DATETIME(3) NULL,
        appeal_status VARCHAR(16) NULL,
        appeal_answer TEXT NULL,
        KEY member_notices_user (user_id, created_at),
        KEY member_notices_appeal (appeal_status, appeal_at),
        CONSTRAINT member_notices_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE moderator_notes (
        id CHAR(36) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        author_id CHAR(36) NULL,
        note TEXT NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY moderator_notes_user (user_id, created_at),
        CONSTRAINT moderator_notes_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE,
        CONSTRAINT moderator_notes_author_fk FOREIGN KEY (author_id) REFERENCES profiles (id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE moderation_log (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        moderator_id CHAR(36) NULL,
        action VARCHAR(60) NOT NULL,
        target_user_id CHAR(36) NULL,
        target_type VARCHAR(20) NULL,
        target_id CHAR(36) NULL,
        note TEXT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY moderation_log_user (target_user_id, created_at),
        KEY moderation_log_date (created_at),
        CONSTRAINT moderation_log_mod_fk FOREIGN KEY (moderator_id) REFERENCES profiles (id) ON DELETE SET NULL,
        CONSTRAINT moderation_log_target_fk FOREIGN KEY (target_user_id) REFERENCES profiles (id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

      `CREATE TABLE push_subscriptions (
        id CHAR(36) NOT NULL PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        endpoint VARCHAR(700) NOT NULL,
        p256dh VARCHAR(200) NOT NULL,
        auth VARCHAR(100) NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        UNIQUE KEY push_endpoint (endpoint(255)),
        KEY push_user (user_id),
        CONSTRAINT push_user_fk FOREIGN KEY (user_id) REFERENCES profiles (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    ],
  },
  {
    id: '002_groupes',
    sql: [
      `INSERT IGNORE INTO community_groups (id, slug, name, description, kind) VALUES
        (UUID(), 'debuter', 'Débuter en polyamour', 'Questions, doutes et premiers pas : ici, aucune question n''est bête.', 'theme'),
        (UUID(), 'jalousie-compersion', 'Jalousie et compersion', 'Parler de ses émotions, les comprendre et les traverser.', 'theme'),
        (UUID(), 'communication-accords', 'Communication et accords', 'Négocier, poser ses limites, faire évoluer ses accords.', 'theme'),
        (UUID(), 'parentalite', 'Parentalité poly', 'Enfants, familles recomposées et organisation du quotidien.', 'theme'),
        (UUID(), 'anarchie-relationnelle', 'Anarchie relationnelle', 'Des relations sans hiérarchie imposée.', 'theme'),
        (UUID(), 'lgbtqia', 'Poly et LGBTQIA+', 'Un espace pour les personnes queer, trans et non binaires.', 'theme'),
        (UUID(), 'lectures', 'Livres, podcasts et ressources', 'Partager ce qui nous aide à penser nos relations.', 'theme'),
        (UUID(), 'ile-de-france', 'Paris et Île-de-France', 'Échanges et rencontres conviviales en Île-de-France.', 'region'),
        (UUID(), 'auvergne-rhone-alpes', 'Lyon et Auvergne-Rhône-Alpes', 'Échanges et rencontres conviviales en AURA.', 'region'),
        (UUID(), 'sud-est', 'Sud-Est et Méditerranée', 'Marseille, Nice, Montpellier et alentours.', 'region'),
        (UUID(), 'sud-ouest', 'Sud-Ouest', 'Bordeaux, Toulouse et alentours.', 'region'),
        (UUID(), 'grand-ouest', 'Grand Ouest', 'Nantes, Rennes, Bretagne et Normandie.', 'region'),
        (UUID(), 'nord-est', 'Nord et Est', 'Lille, Strasbourg, Nancy et alentours.', 'region'),
        (UUID(), 'belgique', 'Belgique', 'Bruxelles, Wallonie et toute la Belgique francophone.', 'region'),
        (UUID(), 'suisse-romande', 'Suisse romande', 'Genève, Lausanne et toute la Romandie.', 'region'),
        (UUID(), 'quebec', 'Québec', 'Montréal, Québec et toute la francophonie canadienne.', 'region')`,
    ],
  },
  {
    id: '003_preferences',
    sql: [
      `ALTER TABLE profiles
        ADD COLUMN pref_looking_for TEXT NULL,
        ADD COLUMN pref_genders TEXT NULL,
        ADD COLUMN pref_situation VARCHAR(16) NULL,
        ADD COLUMN theme VARCHAR(8) NULL`,
    ],
  },
];
