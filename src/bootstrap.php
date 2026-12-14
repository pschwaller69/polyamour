<?php
declare(strict_types=1);

define('APP_DIR', dirname(__DIR__));
define('APP_VERSION', '0.1.0');

$cfgFile = APP_DIR . '/config.local.php';
if (!is_file($cfgFile)) {
    http_response_code(500);
    exit('config.local.php manquant (voir config.sample.php)');
}
$GLOBALS['CFG'] = require $cfgFile;
date_default_timezone_set('Europe/Paris');
mb_internal_encoding('UTF-8');

if (cfg('env') === 'dev') {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', '0');
}

function cfg(string $k, $default = null)
{
    return $GLOBALS['CFG'][$k] ?? $default;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO(
        'mysql:host=' . cfg('db_host') . ';dbname=' . cfg('db_name') . ';charset=utf8mb4',
        cfg('db_user'),
        cfg('db_pass'),
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
    $pdo->exec("SET time_zone = '+01:00'");
    return $pdo;
}

function q(string $sql, array $p = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($p);
    return $st;
}

function q1(string $sql, array $p = []): ?array
{
    $r = q($sql, $p)->fetch();
    return $r ?: null;
}

function e(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function url(string $path = '/'): string
{
    return rtrim((string)cfg('app_url'), '/') . $path;
}

function redirect(string $path): never
{
    header('Location: ' . $path, true, 303);
    exit;
}

function flash(?string $msg = null, string $type = 'info'): ?array
{
    if ($msg !== null) {
        $_SESSION['flash'] = ['msg' => $msg, 'type' => $type];
        return null;
    }
    $f = $_SESSION['flash'] ?? null;
    unset($_SESSION['flash']);
    return $f;
}

function render(string $view, array $vars = [], string $title = 'Polyamour'): void
{
    extract($vars, EXTR_SKIP);
    ob_start();
    require APP_DIR . '/views/' . $view . '.php';
    $content = ob_get_clean();
    require APP_DIR . '/views/layout.php';
}

function not_found(): never
{
    http_response_code(404);
    render('message', ['heading' => 'Page introuvable', 'text' => "Cette page n'existe pas."], 'Introuvable');
    exit;
}

require APP_DIR . '/src/session.php';
require APP_DIR . '/src/auth.php';
require APP_DIR . '/src/mail.php';
