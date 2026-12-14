# Polyamour

PWA de rencontres et de communauté pour les personnes polyamoureuses (https://polyamou.re).
Cadrage : document « Polyamour : document de cadrage ». PHP 8 + MySQL, hébergé chez o2switch.

## Arborescence
```
public/        racine web (index.php = routeur, assets, manifest, service worker)
src/           code (bootstrap, session, auth, mail, routes)
views/         gabarits HTML
migrations/    SQL appliqué automatiquement au déploiement (NNN_nom.sql, jamais modifier un fichier déjà passé)
bin/           migrate.php, make-admin.php, autodeploy.sh
storage/       sessions, journaux (hors dépôt)
config.local.php   configuration serveur (hors dépôt, voir config.sample.php)
```

## Mise en ligne automatique
- Le dépôt est cloné par cPanel (Git Version Control) dans `~/repositories/polyamour`.
- Une tâche cron lance `bin/autodeploy.sh` toutes les 5 minutes : s'il y a un nouveau commit sur `main`,
  cPanel le récupère et exécute `.cpanel.yml` (copie vers `~/polyamou.re`, puis migrations).
- Donc : **push sur `main` = en ligne en 5 minutes maximum.** Suivi : https://polyamou.re/version et `~/polyamou.re/storage/deploy.log`.

## Administration
Donner le rôle admin à un compte (Terminal cPanel) :
```
php ~/polyamou.re/bin/make-admin.php adresse@exemple.fr admin
```

## Feuille de route
- [x] Socle : inscription, e-mail, charte + consentement RGPD, questionnaire, profil, validation par modérateur, export / suppression, PWA
- [ ] Photos de profil + selfie de vérification + détection de nudité
- [ ] Découverte, likes, matchs
- [ ] Messagerie
- [ ] Liens entre partenaires
- [ ] Communauté (fil, groupes)
- [ ] Signalements
