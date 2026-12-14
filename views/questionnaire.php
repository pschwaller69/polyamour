<?php $step = 2; require __DIR__ . '/_steps.php'; $sel = explode(',', (string)$v['seeks']); ?>
<div class="card narrow">
<h1>Vos intentions</h1>
<p class="muted">Ces réponses ne sont lues que par l’équipe de modération.</p>
<?php require __DIR__ . '/_errors.php'; ?>
<form method="post">
  <?= csrf_field() ?>
  <fieldset><legend>Que cherchez-vous ?</legend>
    <?php foreach (SEEKS as $k => $l): ?><label class="check"><input type="checkbox" name="seeks[]" value="<?= $k ?>" <?= in_array($k, $sel, true) ? 'checked' : '' ?>> <?= e($l) ?></label><?php endforeach ?>
  </fieldset>
  <fieldset><legend>Votre situation</legend>
    <label class="check"><input type="radio" name="situation" value="solo" <?= $v['situation'] === 'solo' ? 'checked' : '' ?>> Seul·e</label>
    <label class="check"><input type="radio" name="situation" value="en_relation" <?= $v['situation'] === 'en_relation' ? 'checked' : '' ?>> En relation</label>
    <div class="if-relation">
      <label>Nombre de partenaires<input type="number" name="partners_count" min="0" max="20" value="<?= (int)$v['partners_count'] ?>"></label>
      <label>Vos partenaires sont-ils au courant de votre inscription ?
        <select name="partners_informed">
          <option value="sans_objet">—</option>
          <option value="oui" <?= $v['partners_informed'] === 'oui' ? 'selected' : '' ?>>Oui</option>
          <option value="non" <?= $v['partners_informed'] === 'non' ? 'selected' : '' ?>>Non</option>
        </select></label>
    </div>
  </fieldset>
  <label>Mise en situation : un match vous dit qu’il ne veut pas aller plus loin. Que faites-vous ?
    <textarea name="scenario_answer" rows="3" required><?= e($v['scenario_answer']) ?></textarea></label>
  <label>Votre expérience du polyamour et ce que vous en attendez <small>(150 caractères minimum)</small>
    <textarea name="experience" rows="6" required data-count="150"><?= e($v['experience']) ?></textarea></label>
  <button class="btn wide">Continuer</button>
</form>
</div>
