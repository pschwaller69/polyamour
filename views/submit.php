<?php $step = 4; require __DIR__ . '/_steps.php'; ?>
<div class="card narrow">
<h1>Vérifier et envoyer</h1>
<?php if ($u['status'] === 'needs_info' && $u['moderation_note']): ?><p class="flash warn">Demande de la modération : <?= e($u['moderation_note']) ?></p><?php endif ?>
<h3><?= e($p['pseudo']) ?>, <?= age_from($u['birthdate']) ?> ans — <?= e($p['city']) ?></h3>
<p class="pre"><?= e($p['bio']) ?></p>
<p><a href="/profil">Modifier le profil</a> · <a href="/questionnaire">Modifier mes intentions</a></p>
<p>Un membre de l’équipe relit chaque profil avant de le rendre visible, en général sous 48 h. Vous recevrez la réponse par e-mail.</p>
<form method="post"><?= csrf_field() ?><button class="btn wide">Envoyer en validation</button></form>
</div>
