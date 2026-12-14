<?php $steps = ['E-mail', 'Charte', 'Intentions', 'Profil', 'Envoi']; ?>
<ol class="steps"><?php foreach ($steps as $i => $s): ?><li class="<?= $i < $step ? 'done' : ($i === $step ? 'cur' : '') ?>"><?= e($s) ?></li><?php endforeach ?></ol>
