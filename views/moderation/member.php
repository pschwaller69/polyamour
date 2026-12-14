<p><a href="/moderation">← File de validation</a></p>
<h1><?= e($p['pseudo'] ?? '(sans profil)') ?> <small class="badge"><?= e(STATUS_LABELS[$m['status']] ?? $m['status']) ?></small></h1>
<div class="grid2">
<div class="card">
  <h3>Profil</h3>
  <?php if ($p): ?>
  <p><?= age_from($m['birthdate']) ?> ans — <?= e($p['city']) ?><?= $p['gender'] ? ' — ' . e($p['gender']) : '' ?><?= $p['invisible'] ? ' — invisible' : '' ?></p>
  <p class="pre"><?= e($p['bio']) ?></p>
  <?php endif ?>
  <p class="muted">Inscrit le <?= e(date('d/m/Y', strtotime($m['created_at']))) ?> · e-mail <?= $m['email_verified_at'] ? 'confirmé' : 'non confirmé' ?></p>
</div>
<div class="card">
  <h3>Intentions</h3>
  <?php if ($i): ?>
  <p><strong>Cherche :</strong> <?= e(implode(', ', array_map(fn($k) => SEEKS[$k] ?? $k, explode(',', $i['seeks'])))) ?></p>
  <p><strong>Situation :</strong> <?= $i['situation'] === 'solo' ? 'seul·e' : 'en relation, ' . (int)$i['partners_count'] . ' partenaire(s), au courant : ' . e($i['partners_informed']) ?></p>
  <p><strong>Mise en situation :</strong></p><p class="pre"><?= e($i['scenario_answer']) ?></p>
  <p><strong>Expérience :</strong></p><p class="pre"><?= e($i['experience']) ?></p>
  <?php endif ?>
</div>
</div>
<div class="card">
  <h3>Décision</h3>
  <form method="post" action="/moderation/decision">
    <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int)$m['id'] ?>">
    <label>Motif / message au membre <small>(obligatoire sauf pour valider ; une note interne n’est pas envoyée)</small><textarea name="note" rows="3"></textarea></label>
    <div class="actions">
      <button class="btn" name="action" value="approve">Valider</button>
      <button class="btn ghost" name="action" value="needs_info">Demander un complément</button>
      <button class="btn ghost" name="action" value="refuse">Refuser</button>
      <button class="btn ghost" name="action" value="note">Note interne</button>
      <button class="btn danger" name="action" value="suspend">Suspendre</button>
      <button class="btn danger" name="action" value="ban">Bannir</button>
    </div>
  </form>
</div>
<?php if ($log): ?><h3>Historique</h3><ul class="log"><?php foreach ($log as $l): ?><li><?= e(date('d/m/Y H:i', strtotime($l['created_at']))) ?> — <?= e($l['action']) ?><?= $l['mod_pseudo'] ? ' par ' . e($l['mod_pseudo']) : '' ?><?= $l['note'] ? ' : ' . e($l['note']) : '' ?></li><?php endforeach ?></ul><?php endif ?>
