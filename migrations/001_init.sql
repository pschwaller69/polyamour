-- Socle : comptes, charte, questionnaire, profils, modération
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  birthdate     DATE NOT NULL,
  role          ENUM('member','moderator','admin') NOT NULL DEFAULT 'member',
  status        ENUM('email_pending','onboarding','pending_review','needs_info','active','refused','suspended','banned')
                NOT NULL DEFAULT 'email_pending',
  email_token   CHAR(64) NULL,
  email_verified_at DATETIME NULL,
  charter_accepted_at DATETIME NULL,
  sensitive_consent_at DATETIME NULL,
  submitted_at  DATETIME NULL,
  reviewed_at   DATETIME NULL,
  trial_until   DATETIME NULL,
  moderation_note TEXT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at  DATETIME NULL,
  INDEX (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE intentions (
  user_id        INT UNSIGNED PRIMARY KEY,
  seeks          SET('durable','secondaire','amitie','communaute') NOT NULL,
  situation      ENUM('solo','en_relation') NOT NULL,
  partners_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  partners_informed ENUM('oui','non','sans_objet') NOT NULL DEFAULT 'sans_objet',
  scenario_answer TEXT NOT NULL,
  experience     TEXT NOT NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE profiles (
  user_id     INT UNSIGNED PRIMARY KEY,
  pseudo      VARCHAR(40) NOT NULL,
  city        VARCHAR(80) NOT NULL,
  gender      VARCHAR(40) NULL,
  bio         TEXT NOT NULL,
  invisible   TINYINT(1) NOT NULL DEFAULT 0,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE moderation_log (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  moderator_id INT UNSIGNED NULL,
  action       VARCHAR(30) NOT NULL,
  note         TEXT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE login_attempts (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ip         VARCHAR(45) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
