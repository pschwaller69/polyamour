<?php
// Donne un rôle à un compte existant. Usage (Terminal cPanel) :
//   php ~/polyamou.re/bin/make-admin.php adresse@exemple.fr [admin|moderator|member]
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/src/bootstrap.php';
[$_, $email, $role] = $argv + [null, null, 'admin'];
if (!$email || !in_array($role, ['admin', 'moderator', 'member'], true)) exit("Usage : php make-admin.php email [admin|moderator|member]\n");
$n = q('UPDATE users SET role = ? WHERE email = ?', [$role, mb_strtolower(trim($email))])->rowCount();
echo $n ? "$email est maintenant $role\n" : "Aucun compte avec l'adresse $email\n";
