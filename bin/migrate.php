<?php
// Applique les fichiers migrations/NNN_*.sql pas encore passés. Lancé à chaque déploiement.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/src/bootstrap.php';

db()->exec('CREATE TABLE IF NOT EXISTS migrations (name VARCHAR(190) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB');
$done = array_flip(q('SELECT name FROM migrations')->fetchAll(PDO::FETCH_COLUMN));
$files = glob(APP_DIR . '/migrations/*.sql');
sort($files);
foreach ($files as $f) {
    $name = basename($f);
    if (isset($done[$name])) continue;
    $sql = file_get_contents($f);
    foreach (array_filter(array_map('trim', preg_split('/;\s*\n/', $sql))) as $stmt) {
        if (preg_match('/^(--[^\n]*\n?)*$/', $stmt)) continue;
        db()->exec($stmt);
    }
    q('INSERT INTO migrations (name) VALUES (?)', [$name]);
    echo date('Y-m-d H:i:s') . " migration $name appliquée\n";
}
