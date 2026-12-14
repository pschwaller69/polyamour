<?php if (!empty($err)): ?><div class="flash warn"><?php foreach ((array)$err as $m): ?><div><?= e($m) ?></div><?php endforeach ?></div><?php endif ?>
