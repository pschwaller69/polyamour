<?php $step = 0; require __DIR__ . '/_steps.php'; ?>
<div class="card narrow">
<h1>Confirmez votre adresse</h1>
<p>Un e-mail vient de partir vers <strong><?= e($u['email']) ?></strong>. Ouvrez le lien qu’il contient pour continuer votre inscription.</p>
<p class="muted">Rien reçu ? Regardez dans les indésirables, ou :</p>
<form method="post"><?= csrf_field() ?><button class="btn ghost">Renvoyer l’e-mail</button></form>
</div>
