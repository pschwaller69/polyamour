<?php require_once __DIR__ . '/_charter_items.php'; ?>
<h1>La charte</h1>
<p class="lead">Polyamour est l’espace des relations multiples <strong>honnêtes, consenties et durables</strong>. Il est réservé aux personnes majeures et francophones.</p>
<div class="grid2">
  <div class="card"><h3>Ce que l’on accueille</h3><ul>
    <li>Les personnes polyamoureuses ou en non-monogamie éthique, seules ou déjà en relation.</li>
    <li>Les personnes en couple qui ouvrent leur relation, avec l’accord de chaque partenaire.</li>
    <li>Les personnes curieuses qui veulent apprendre et échanger.</li></ul></div>
  <div class="card"><h3>Ce que l’on refuse</h3><ul>
    <li>Les profils qui cherchent uniquement du sexe, les « plans », l’échangisme et le libertinage.</li>
    <li>Le contenu sexuellement explicite, en photo comme en message.</li>
    <li>La tromperie : une personne en couple déclare sa situation et l’accord de ses partenaires.</li>
    <li>La prostitution, le harcèlement, la haine, les faux profils et les mineurs.</li></ul></div>
</div>
<h2>Les cinq engagements</h2>
<ol class="charter"><?php foreach (CHARTER as [$t, $d]): ?><li><strong><?= e($t) ?></strong> — <?= e($d) ?></li><?php endforeach ?></ol>
