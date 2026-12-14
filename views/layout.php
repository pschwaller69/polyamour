<?php $me = current_user(); $f = flash(); ?>
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= e($title) ?></title>
<meta name="description" content="Polyamour : rencontres et communauté pour les relations multiples honnêtes, consenties et durables.">
<meta name="theme-color" content="#5b2a4e">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/assets/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icons/icon-192.png">
<link rel="stylesheet" href="/assets/app.css?v=<?= APP_VERSION ?>">
<script src="/assets/app.js?v=<?= APP_VERSION ?>" defer></script>
</head>
<body>
<header class="top">
  <a class="brand" href="/"><img src="/assets/icons/icon.svg" alt="" width="28" height="28"> Polyamour</a>
  <nav>
    <?php if ($me): ?>
      <?php if (in_array($me['role'], ['moderator', 'admin'], true)): ?><a href="/moderation">Modération</a><?php endif ?>
      <a href="/parametres">Paramètres</a>
      <form method="post" action="/deconnexion" class="inline"><?= csrf_field() ?><button class="link">Déconnexion</button></form>
    <?php else: ?>
      <a href="/connexion">Connexion</a>
      <a class="btn small" href="/inscription">S'inscrire</a>
    <?php endif ?>
  </nav>
</header>
<main>
<?php if ($f): ?><p class="flash <?= e($f['type']) ?>"><?= e($f['msg']) ?></p><?php endif ?>
<?= $content ?>
</main>
<footer class="foot">
  <a href="/la-charte">La charte</a> · Réservé aux personnes majeures · v<?= APP_VERSION ?>
</footer>
<button id="install" class="btn install" hidden>Installer l'application</button>
</body>
</html>
