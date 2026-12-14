<h1>Modération</h1>
<p class="muted"><?php foreach ($counts as $s => $n): ?><?= e(STATUS_LABELS[$s] ?? $s) ?> : <?= (int)$n ?> · <?php endforeach ?></p>
<h2>Profils à valider (<?= count($rows) ?>)</h2>
<?php if (!$rows): ?><p>Aucun profil en attente.</p><?php else: ?>
<table class="list"><tr><th>Pseudo</th><th>Âge</th><th>Ville</th><th>Envoyé</th></tr>
<?php foreach ($rows as $r): ?>
<tr><td><a href="/moderation/membre?id=<?= (int)$r['id'] ?>"><?= e($r['pseudo']) ?></a></td><td><?= age_from($r['birthdate']) ?></td><td><?= e($r['city']) ?></td><td><?= e(date('d/m H:i', strtotime($r['submitted_at']))) ?></td></tr>
<?php endforeach ?></table>
<?php endif ?>
