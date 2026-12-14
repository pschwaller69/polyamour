<div class="card narrow">
<h1>Bonjour <?= e($p['pseudo'] ?? '') ?></h1>
<?php if ($u['status'] === 'pending_review'): ?>
  <p>Votre profil est <strong>en attente de validation</strong>. Vous recevrez un e-mail dès qu’un membre de l’équipe l’aura relu.</p>
<?php elseif ($u['status'] === 'refused'): ?>
  <p>Votre profil n’a pas été validé.<?php if ($u['moderation_note']): ?> Motif : <?= e($u['moderation_note']) ?><?php endif ?></p>
  <p class="muted">Pour contester, répondez à l’e-mail reçu.</p>
<?php elseif ($u['status'] === 'active'): ?>
  <p>Votre profil est <strong>validé</strong>.</p>
  <p class="muted">La découverte des profils, la messagerie et la communauté arrivent dans les prochaines mises à jour.</p>
  <p><a class="btn ghost" href="/profil">Modifier mon profil</a></p>
<?php endif ?>
</div>
