<?php if ($u['status'] !== 'active') { $step = 3; require __DIR__ . '/_steps.php'; } ?>
<div class="card narrow">
<h1>Votre profil</h1>
<p class="muted">Ce que les autres membres verront. Pas de nom de famille, pas de coordonnées.</p>
<?php require __DIR__ . '/_errors.php'; ?>
<form method="post">
  <?= csrf_field() ?>
  <label>Prénom ou pseudo<input name="pseudo" value="<?= e($v['pseudo']) ?>" maxlength="40" required></label>
  <label>Ville<input name="city" value="<?= e($v['city']) ?>" maxlength="80" required autocomplete="address-level2"></label>
  <label>Genre <small>(facultatif, en vos mots)</small><input name="gender" value="<?= e($v['gender']) ?>" maxlength="40"></label>
  <label>Présentation <small>(100 caractères minimum)</small><textarea name="bio" rows="7" required data-count="100"><?= e($v['bio']) ?></textarea></label>
  <label class="check"><input type="checkbox" name="invisible" value="1" <?= $v['invisible'] ? 'checked' : '' ?>> Mode invisible : mon profil n’apparaît pas dans la découverte.</label>
  <p class="muted">Les photos et le selfie de vérification arrivent dans la prochaine version.</p>
  <button class="btn wide">Enregistrer</button>
</form>
</div>
