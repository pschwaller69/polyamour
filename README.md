# Polyamour

PWA francophone de rencontres et de communauté pour les personnes polyamoureuses : relations honnêtes, consenties et durables, profils validés par des humains.

- **Application** : Next.js 16 (App Router) + TypeScript + Tailwind CSS, installable comme une application (PWA).
- **Hébergement** : o2switch (France), application Node.js + base MySQL/MariaDB + photos sur le disque de l'hébergement.
- **Mise à jour automatique** : chaque modification de la branche `main` sur GitHub est testée puis mise en ligne (GitHub Actions → FTP → redémarrage).
- **Sécurité** : toutes les règles d'accès sont vérifiées par le serveur. Le navigateur ne voit jamais la date de naissance, les coordonnées ni les photos non validées des autres membres. Mots de passe chiffrés (scrypt), sessions en cookie sécurisé, protection contre les requêtes d'autres sites et limitation des tentatives.

## Fonctionnalités

| Module | Contenu |
| --- | --- |
| Inscription | E-mail + mot de passe ou lien magique, 18 ans minimum, charte en 5 engagements acceptés un par un, CGU, consentement RGPD art. 9 séparé, questionnaire d'intentions (8 questions, sans option « sexe uniquement », mise en situation, texte libre de 150 caractères minimum), 1 à 6 photos, selfie de vérification avec geste, envoi en file de validation |
| Filtres anti « juste sexe » | Question directe qui bloque l'inscription, partenaires obligatoirement au courant, détection automatique de mots-clés (sexuels, libertinage, commercial, coordonnées externes, réponses courtes ou copiées) qui envoie le profil en relecture approfondie, détection de nudité optionnelle (Sightengine) |
| Match | Découverte par distance (5 à 200 km autour du centre de la ville, arrondie à 5 km) et âge, filtres par intention, situation et genre, like / passer, match réciproque, période d'essai de 14 jours (20 likes et 5 nouvelles conversations par 24 h) |
| Messagerie | Conversations entre personnes qui ont matché, actualisées toutes les 3 secondes, accusés de lecture, signalement d'un message, annulation du match |
| Partenaires | Lien entre profils avec accord des deux côtés (« en relation avec Léa »), retirable à tout moment |
| Communauté | Fil d'actualité (texte + image), commentaires, réactions, 16 groupes thématiques et régionaux, accessible même sans activer les rencontres |
| Sécurité | Signaler (profil, photo, message, publication, commentaire), bloquer, mode invisible, masquage automatique d'un contenu après 3 signalements |
| Modération | Files : inscriptions, signaux automatiques, photos, selfies, signalements triés par gravité avec retard mis en évidence, recours. Dossier de chaque membre (historique, notes internes, journal), sanctions motivées (avertissement, suspension, bannissement), rôles modérateur / admin |
| RGPD | Export de toutes ses données en un clic, suppression du compte en un clic, durées de conservation automatisées, photos sans métadonnées GPS, photos servies uniquement aux membres autorisé·es, notifications sans contenu, données hébergées en France |
| PWA | Installation sur l'écran d'accueil, page hors ligne, notifications push optionnelles |

## Mettre en ligne sur o2switch (environ 1 heure)

Tout se fait dans ton **cPanel o2switch** puis dans **GitHub**. Il n'y a rien à installer sur ton ordinateur.

### 0. Si l'ancien site PHP (socle V0.1) est en place

Une première version en PHP a été installée sur o2switch avec une mise à jour par cPanel (Git Version Control + tâche cron toutes les 5 minutes). Elle est remplacée par cette version. Avant de suivre les étapes ci-dessous :

1. cPanel > **Tâches cron** : supprime la tâche qui lance `bin/autodeploy.sh`.
2. cPanel > **Gestionnaire de fichiers** : renomme le dossier `polyamou.re` en `polyamou.re-ancien-php`, puis crée un dossier `polyamou.re` vide avec un sous-dossier `public` vide (le domaine pointe dessus ; l'étape 4 y branchera l'application).
3. Facultatif : cPanel > **Git Version Control** : retire le dépôt `repositories/polyamour`, il ne sert plus.
4. La base MySQL peut être **réutilisée telle quelle** : au premier démarrage, les anciennes tables PHP sont renommées avec le préfixe `php_` (rien n'est supprimé) et le nouveau schéma est créé. Les comptes de test de la V0.1 ne sont pas repris : il faudra se réinscrire.

### 1. Le domaine et le HTTPS

1. cPanel > **Domaines** : ajoute le domaine (ou sous-domaine) du site, par exemple `polyamou.re`.
2. cPanel > **Let's Encrypt SSL** (ou AutoSSL) : active le certificat HTTPS pour ce domaine. Le site **doit** être en HTTPS (connexion, cookies, notifications).

### 2. La base de données

cPanel > **Bases de données MySQL** :

1. Crée une base, par exemple `compte_polyamour`.
2. Crée un utilisateur MySQL avec un mot de passe fort.
3. Ajoute l'utilisateur à la base avec **tous les privilèges**.

Les tables sont créées **automatiquement** au premier démarrage de l'application (et mises à jour à chaque nouvelle version). Rien à importer dans phpMyAdmin.

### 3. L'adresse e-mail d'envoi

cPanel > **Comptes de messagerie** : crée par exemple `contact@polyamou.re`. Elle sert à envoyer les e-mails de confirmation, de connexion et de mot de passe oublié. Les réglages SMTP sont indiqués dans « Connect Devices » (en général serveur `mail.ton-domaine`, port 465).

### 4. L'application Node.js

cPanel > **Setup Node.js App** > **Create Application** :

| Champ | Valeur |
| --- | --- |
| Node.js version | la plus récente proposée (20 minimum, 22 conseillé) |
| Application mode | Production |
| Application root | `polyamour-app` |
| Application URL | ton domaine (`polyamou.re`) |
| Application startup file | `server.js` |

Puis, dans la même page, ajoute ces **variables d'environnement** (bouton « Add variable ») :

| Variable | Exemple / rôle |
| --- | --- |
| `SITE_URL` | `https://polyamou.re` |
| `DB_HOST` | `localhost` |
| `DB_NAME` | `compte_polyamour` |
| `DB_USER` | `compte_polyamour` |
| `DB_PASSWORD` | le mot de passe de l'utilisateur MySQL |
| `SMTP_HOST` | `mail.polyamou.re` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | `contact@polyamou.re` |
| `SMTP_PASSWORD` | le mot de passe de la boîte |
| `MAIL_FROM` | `Polyamour <contact@polyamou.re>` |
| `ADMIN_EMAILS` | ton adresse e-mail (tu deviendras admin, voir étape 7) |
| `CRON_SECRET` | une longue chaîne aléatoire (40 caractères ou plus) |

Enregistre, puis **ne clique pas** sur « Run NPM Install » : l'application arrive déjà prête (étape 6). Les photos sont rangées dans `~/polyamour-data/uploads`, en dehors du dossier de l'application, pour ne jamais être effacées par une mise à jour (variable `UPLOAD_DIR` pour changer d'emplacement).

### 5. Le compte FTP pour les mises à jour

cPanel > **Comptes FTP** : crée un compte FTP dont le dossier est `polyamour-app` (le même que « Application root »). Note le serveur FTP (indiqué dans « Configure FTP Client », souvent `ftp.ton-domaine`), l'identifiant complet et le mot de passe.

### 6. Le déploiement automatique depuis GitHub

Sur GitHub, dans le dépôt : **Settings > Secrets and variables > Actions > New repository secret**, crée :

| Secret | Valeur |
| --- | --- |
| `FTP_SERVER` | serveur FTP, ex. `ftp.polyamou.re` (sans `ftp://`) |
| `FTP_USERNAME` | identifiant du compte FTP, ex. `deploiement@polyamou.re` |
| `FTP_PASSWORD` | mot de passe du compte FTP |
| `FTP_DIR` | `./` si le compte FTP s'ouvre directement sur `polyamour-app`, sinon `polyamour-app/` |
| `SITE_URL` | `https://polyamou.re` (sert à vérifier que le site répond après chaque mise en ligne) |
| `FTP_PROTOCOL` | facultatif : `ftps` par défaut, mets `ftp` seulement si la connexion chiffrée échoue |

Ensuite, **à chaque mise à jour de la branche `main`** (fusion d'une pull request, modification sur GitHub…), l'onglet **Actions** :

1. installe et construit l'application ;
2. lance les tests de bout en bout sur une vraie base MariaDB (plus de 120 vérifications : inscription, validation, match, messages, signalements, sanctions, RGPD…) ;
3. si tout est vert, envoie la nouvelle version sur o2switch par FTP (avec reprise automatique en cas de coupure) et redémarre l’application ;
4. vérifie que le site répond.

Si un test échoue, rien n'est mis en ligne et la version précédente reste en place. Chaque envoi prend quelques minutes (environ 1 500 fichiers, 23 Mo). Tu peux aussi relancer une mise en ligne à la main : Actions > « Tester et déployer sur o2switch » > **Run workflow**.

### 7. Devenir administrateur

1. Vérifie que ton adresse figure dans la variable `ADMIN_EMAILS` (étape 4).
2. Inscris-toi sur le site avec cette adresse et complète ton profil jusqu'à l'envoi du dossier.
3. Tu deviens automatiquement **admin** et ton profil est validé. L'onglet **Modération** apparaît.
4. Depuis la fiche d'un membre (Modération > Membres), tu peux nommer d'autres modérateurs ou modératrices.

### 8. La tâche quotidienne (RGPD)

cPanel > **Tâches cron** > ajoute une tâche **une fois par jour** (par exemple à 4 h) :

```
curl -s "https://polyamou.re/api/cron?secret=TON_CRON_SECRET" > /dev/null
```

Elle applique les durées de conservation : avertissement par e-mail un mois avant la suppression d'un compte inactif depuis 2 ans, suppression des inscriptions abandonnées depuis 90 jours, du journal de modération après 1 an, des demandes de vérification closes après 30 jours, des sessions et jetons expirés.

### 9. Options (recommandées avant l'ouverture publique)

**Notifications push** : génère une paire de clés VAPID (`npx web-push generate-vapid-keys` sur un ordinateur avec Node.js, ou un générateur de clés VAPID en ligne), puis ajoute dans les variables de l'application `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT` (`mailto:contact@polyamou.re`), et redémarre l'application (bouton « Restart »). Les notifications sont discrètes : ni nom, ni contenu.

**Détection automatique de nudité** : crée un compte [Sightengine](https://sightengine.com) et ajoute `SIGHTENGINE_USER` et `SIGHTENGINE_SECRET`. Les photos explicites sont alors refusées automatiquement et le profil passe en relecture. Ajoute Sightengine dans la liste des sous-traitants de la politique de confidentialité.

**Sauvegardes** : o2switch sauvegarde ton espace (JetBackup dans cPanel), base de données et dossier `polyamour-data` compris. Vérifie une restauration avant l'ouverture.

### 10. Avant d'ouvrir au public

- Complète les mentions entre crochets dans `src/app/mentions-legales`, `src/app/cgu` et `src/app/confidentialite`, et fais relire ces pages par un·e juriste.
- Réalise l'analyse d'impact (AIPD) et le registre des traitements : obligatoires ici (données sensibles + géolocalisation).

### En cas de souci

- **Le site affiche une erreur** : cPanel > Setup Node.js App > ton application : vérifie les variables, puis consulte le fichier `stderr.log` (ou `passenger.log`) dans le dossier `polyamour-app`.
- **« Base de données non configurée »** : une variable `DB_*` manque ou est mal orthographiée.
- **Aucun e-mail reçu** : vérifie les variables `SMTP_*`. Sans SMTP, les e-mails sont seulement écrits dans le journal de l'application.
- **Le déploiement GitHub échoue à l'étape FTP** : vérifie les secrets ; essaie `FTP_PROTOCOL` = `ftp`.

## Développement

Il faut Node.js 20+ et une base MySQL ou MariaDB.

```bash
npm install
cp .env.example .env.local   # puis renseigne DB_* (une base locale) et SITE_URL=http://localhost:3000
npm run dev                  # http://localhost:3000 (sans SMTP, les liens des e-mails s'affichent dans le terminal)
npm run lint                 # vérification TypeScript
```

Tests de bout en bout (construit l'application, la démarre et joue tous les scénarios sur une base de test **vidée au départ**) :

```bash
DB_HOST=127.0.0.1 DB_USER=… DB_PASSWORD=… DB_NAME=polyamour_test npm test
```

### Organisation

```
src/server/            serveur : base de données et migrations, comptes et sessions, e-mails, fichiers, push
src/server/actions/    règles métier (profil, match, messages, communauté, signalements, modération, RGPD)
src/app/api/           points d'entrée : actions, envoi et affichage des photos, tâche quotidienne
src/app/               pages (inscription, découverte, messages, communauté, profil, modération, pages légales)
src/components/        composants partagés
src/lib/               appel du serveur, libellés français, photos, géocodage, push
scripts/               préparation du dossier envoyé sur o2switch, tests de bout en bout
.github/workflows/     tests et mise en ligne automatiques
public/sw.js           service worker (hors ligne + push)
```

Pour faire évoluer la base, ajoute une nouvelle entrée à la fin de `src/server/migrations.ts` (ne modifie jamais une migration déjà en ligne) : elle s'appliquera toute seule au prochain démarrage.

La recherche de ville utilise l'API de géocodage gratuite d'Open-Meteo ; seul le centre de la ville est enregistré.
