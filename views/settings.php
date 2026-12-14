<div class="card narrow">
<h1>Paramètres</h1>
<p>Compte : <?= e($u['email']) ?> — statut : <?= e(STATUS_LABELS[$u['status']] ?? $u['status']) ?></p>
<h3>Mes données</h3>
<p><a class="btn ghost" href="/mes-donnees">Télécharger mes données (JSON)</a></p>
<h3>Supprimer mon compte</h3>
<p class="muted">Suppression immédiate et définitive de votre compte, de vos réponses et de votre profil.</p>
<form method="post" action="/supprimer-compte" data-confirm="Supprimer définitivement votre compte ?">
  <?= csrf_field() ?>
  <label>Mot de passe<input type="password" name="password" required autocomplete="current-password"></label>
  <button class="btn danger">Supprimer mon compte</button>
</form>
</div>
