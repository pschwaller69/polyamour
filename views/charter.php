<?php require_once __DIR__ . '/_charter_items.php'; $step = 1; require __DIR__ . '/_steps.php'; ?>
<div class="card narrow">
<h1>La charte</h1>
<p>Polyamour est l’espace des relations multiples <strong>honnêtes, consenties et durables</strong>. Pour entrer, cochez chaque engagement.</p>
<?php require __DIR__ . '/_errors.php'; ?>
<form method="post">
  <?= csrf_field() ?>
  <?php foreach (CHARTER as $n => [$t, $d]): ?>
    <label class="check"><input type="checkbox" name="c<?= $n ?>" value="1" required> <span><strong><?= e($t) ?></strong> — <?= e($d) ?></span></label>
  <?php endforeach ?>
  <hr>
  <label class="check"><input type="checkbox" name="consent" value="1" required> <span>J’accepte que Polyamour traite des données sur ma vie relationnelle, qui sont des données sensibles au sens du RGPD, pour faire fonctionner le service. Je peux retirer ce consentement à tout moment en supprimant mon compte.</span></label>
  <button class="btn wide">J’accepte et je continue</button>
</form>
</div>
