<?php
// Copier en config.local.php à la racine de l'appli (au-dessus de public/). Ne jamais committer.
return [
  'db_host'    => 'localhost',
  'db_name'    => 'compte_polyamour',
  'db_user'    => 'compte_polyapp',
  'db_pass'    => '',
  'app_url'    => 'https://polyamou.re',
  'app_secret' => 'longue-chaine-aleatoire',
  'mail_from'  => 'contact@polyamou.re',
  'env'        => 'prod', // 'dev' affiche les erreurs
];
