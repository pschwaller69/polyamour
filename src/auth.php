<?php
declare(strict_types=1);

function current_user(): ?array
{
    static $u = false;
    if ($u !== false) return $u;
    $id = $_SESSION['uid'] ?? null;
    $u = $id ? q1('SELECT * FROM users WHERE id = ?', [$id]) : null;
    if ($u && in_array($u['status'], ['banned', 'suspended'], true)) {
        logout();
        $u = null;
    }
    return $u;
}

function login_user(array $user): void
{
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$user['id'];
    q('UPDATE users SET last_seen_at = NOW() WHERE id = ?', [$user['id']]);
}

function logout(): void
{
    $_SESSION = [];
    if (session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(true);
}

function require_login(): array
{
    $u = current_user();
    if (!$u) redirect('/connexion');
    return $u;
}

function require_role(string ...$roles): array
{
    $u = require_login();
    if (!in_array($u['role'], $roles, true)) not_found();
    return $u;
}

/** Envoie le membre à l'étape d'inscription qui lui manque. */
function onboarding_route(array $u): ?string
{
    if ($u['status'] === 'email_pending') return '/verifier-email';
    if (!$u['charter_accepted_at'] || !$u['sensitive_consent_at']) return '/charte';
    if (!q1('SELECT 1 FROM intentions WHERE user_id = ?', [$u['id']])) return '/questionnaire';
    if (!q1('SELECT 1 FROM profiles WHERE user_id = ?', [$u['id']])) return '/profil';
    if (in_array($u['status'], ['onboarding', 'needs_info'], true)) return '/envoyer';
    return null;
}

function too_many_attempts(): bool
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0';
    q('DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 1 DAY');
    $n = (int)q('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND created_at > NOW() - INTERVAL 15 MINUTE', [$ip])->fetchColumn();
    return $n >= 10;
}

function record_attempt(): void
{
    q('INSERT INTO login_attempts (ip) VALUES (?)', [$_SERVER['REMOTE_ADDR'] ?? '0']);
}

function age_from(string $date): int
{
    return (new DateTime($date))->diff(new DateTime('today'))->y;
}

const SEEKS = [
    'durable' => 'Une relation durable',
    'secondaire' => 'Une relation secondaire',
    'amitie' => 'De l’amitié',
    'communaute' => 'Échanger dans la communauté',
];

const STATUS_LABELS = [
    'email_pending' => 'E-mail à confirmer',
    'onboarding' => 'Inscription en cours',
    'pending_review' => 'En attente de validation',
    'needs_info' => 'Complément demandé',
    'active' => 'Validé',
    'refused' => 'Refusé',
    'suspended' => 'Suspendu',
    'banned' => 'Banni',
];
