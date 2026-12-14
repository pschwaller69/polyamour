<?php
declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';
start_session();
security_headers();

$path = rtrim(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/', '/') ?: '/';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'POST') check_csrf();

require APP_DIR . '/src/routes.php';

$routes = [
    'GET /' => 'page_home',
    'GET /la-charte' => 'page_charter_public',
    'GET /inscription' => 'page_register', 'POST /inscription' => 'page_register',
    'GET /connexion' => 'page_login', 'POST /connexion' => 'page_login',
    'POST /deconnexion' => 'page_logout',
    'GET /verifier-email' => 'page_verify_wait', 'POST /verifier-email' => 'page_verify_wait',
    'GET /confirmer' => 'page_confirm',
    'GET /charte' => 'page_charter', 'POST /charte' => 'page_charter',
    'GET /questionnaire' => 'page_questionnaire', 'POST /questionnaire' => 'page_questionnaire',
    'GET /profil' => 'page_profile', 'POST /profil' => 'page_profile',
    'GET /envoyer' => 'page_submit', 'POST /envoyer' => 'page_submit',
    'GET /accueil' => 'page_dashboard',
    'GET /parametres' => 'page_settings',
    'GET /mes-donnees' => 'page_export',
    'POST /supprimer-compte' => 'page_delete',
    'GET /moderation' => 'page_mod_queue',
    'GET /moderation/membre' => 'page_mod_member',
    'POST /moderation/decision' => 'page_mod_decision',
    'GET /version' => 'page_version',
];

$h = $routes["$method $path"] ?? null;
if (!$h) not_found();
$h();
