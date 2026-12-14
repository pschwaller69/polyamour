<div class="card narrow">
<h1>Connexion</h1>
<?php $err = $err ? [$err] : []; require __DIR__ . '/_errors.php'; ?>
<form method="post">
  <?= csrf_field() ?>
  <label>Adresse e-mail<input type="email" name="email" value="<?= e($email) ?>" required autocomplete="email"></label>
  <label>Mot de passe<input type="password" name="password" required autocomplete="current-password"></label>
  <button class="btn wide">Se connecter</button>
</form>
<p class="muted">Pas encore de compte ? <a href="/inscription">Inscription</a></p>
</div>
