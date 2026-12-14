<div class="card narrow">
<h1>Créer mon compte</h1>
<?php require __DIR__ . '/_errors.php'; ?>
<form method="post" novalidate>
  <?= csrf_field() ?>
  <label>Adresse e-mail<input type="email" name="email" value="<?= e($v['email']) ?>" required autocomplete="email"></label>
  <label>Mot de passe <small>(10 caractères minimum)</small><input type="password" name="password" minlength="10" required autocomplete="new-password"></label>
  <label>Date de naissance<input type="date" name="birthdate" value="<?= e($v['birthdate']) ?>" required></label>
  <label class="check"><input type="checkbox" name="adult" value="1" required> Je déclare avoir 18 ans ou plus.</label>
  <button class="btn wide">Continuer</button>
</form>
<p class="muted">Votre date de naissance ne sera affichée que sous forme d’âge. Déjà inscrit·e ? <a href="/connexion">Connexion</a></p>
</div>
