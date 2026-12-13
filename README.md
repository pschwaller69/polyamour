# Polyamour

PWA francophone de rencontres et de communauté pour les personnes polyamoureuses : relations honnêtes, consenties et durables, profils validés par des humains.

- **Application** : Next.js 16 (App Router) + TypeScript + Tailwind CSS, installable comme une application (PWA).
- **Données** : Supabase (PostgreSQL, comptes, fichiers, temps réel), à créer dans une région de l'Union européenne.
- **Sécurité** : toutes les règles d'accès sont dans la base (Row Level Security). Le navigateur ne voit jamais la date de naissance, les coordonnées ni les photos non validées des autres membres.

## Fonctionnalités

| Module | Contenu |
| --- | --- |
| Inscription | E-mail + mot de passe ou lien magique, 18 ans minimum, charte en 5 engagements acceptés un par un, CGU, consentement RGPD art. 9 séparé, questionnaire d'intentions (8 questions, sans option « sexe uniquement », mise en situation, texte libre de 150 caractères minimum), 1 à 6 photos, selfie de vérification avec geste, envoi en file de validation |
| Filtres anti « juste sexe » | Question directe qui bloque l'inscription, partenaires obligatoirement au courant, détection automatique de mots-clés (sexuels, libertinage, commercial, coordonnées externes, réponses courtes ou copiées) qui envoie le profil en relecture approfondie, détection de nudité optionnelle (Sightengine) |
| Match | Découverte par distance (5 à 200 km autour du centre de la ville, arrondie à 5 km) et âge, filtres par intention, situation et genre, like / passer, match réciproque, période d'essai de 14 jours (20 likes et 5 nouvelles conversations par 24 h) |
| Messagerie | Conversations entre personnes qui ont matché, temps réel, accusés de lecture, signalement d'un message, annulation du match |
| Partenaires | Lien entre profils avec accord des deux côtés (« en relation avec Léa »), retirable à tout moment |
| Communauté | Fil d'actualité (texte + image), commentaires, réactions, 16 groupes thématiques et régionaux, accessible même sans activer les rencontres |
| Sécurité | Signaler (profil, photo, message, publication, commentaire), bloquer, mode invisible, masquage automatique d'un contenu après 3 signalements |
| Modération | Files : inscriptions, signaux automatiques, photos, selfies, signalements triés par gravité avec retard mis en évidence, recours. Dossier de chaque membre (historique, notes internes, journal), sanctions motivées (avertissement, suspension, bannissement), rôles modérateur / admin |
| RGPD | Export de toutes ses données en un clic, suppression du compte en un clic, durées de conservation automatisées, photos sans métadonnées GPS, liens de photos temporaires, notifications sans contenu |
| PWA | Installation sur l'écran d'accueil, page hors ligne, notifications push optionnelles |

## Mettre en ligne (environ 1 heure)

Tu as besoin de trois comptes gratuits : **GitHub** (déjà fait), **Supabase** et **Vercel**.

### 1. Créer la base Supabase

1. Sur [supabase.com](https://supabase.com), crée un projet. **Région : Europe (Paris `eu-west-3` ou Frankfurt `eu-central-1`)**. Note le mot de passe de la base.
2. Ouvre **SQL Editor** et exécute, dans l'ordre, le contenu de chacun de ces fichiers (copier-coller puis « Run ») :
   1. `supabase/migrations/20261213000000_schema.sql`
   2. `supabase/migrations/20261213000100_logic.sql`
   3. `supabase/migrations/20261213000200_api.sql`
   4. `supabase/migrations/20261213000300_moderation.sql`
   5. `supabase/migrations/20261213000400_security.sql`

   (Alternative pour développeur : `supabase link` puis `supabase db push`.)
3. **Authentication > Sign In / Providers > Email** : laisse « Confirm email » activé.
4. **Authentication > URL Configuration** : *Site URL* = l'adresse de ton site (ex. `https://polyamour.fr`), et ajoute dans *Redirect URLs* : `https://polyamour.fr/**` (et l'adresse `*.vercel.app` le temps des essais).
5. **Authentication > Emails** : traduis les modèles d'e-mails en français (confirmation, lien magique, réinitialisation). Avant l'ouverture au public, configure un **SMTP** (ex. Brevo) dans *Authentication > Emails > SMTP Settings* : le service d'e-mails intégré de Supabase est très limité en volume.
6. **Database > Extensions** : active `pg_cron`, puis exécute `supabase/cron.sql` dans le SQL Editor (purge automatique des données selon les durées de conservation).
7. **Project Settings > API Keys** : note l'URL du projet, la clé **publishable** et la clé **secret**.

### 2. Déployer sur Vercel

1. Sur [vercel.com](https://vercel.com), « Add New Project » et importe le dépôt `polyamour`.
2. Dans *Environment Variables*, renseigne (voir `.env.example`) :
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (ne jamais la partager)
   - `NEXT_PUBLIC_SITE_URL`
3. *Settings > Functions > Function Region* : choisis **Paris (cdg1)** ou **Frankfurt (fra1)**.
4. Déploie. Pour ton nom de domaine : *Settings > Domains*.

> Le plan gratuit « Hobby » de Vercel est réservé à un usage non commercial. Si Polyamour devient payant (abonnement, dons rémunérés…), passe au plan Pro ou à un hébergeur français comme Scaleway.

### 3. Devenir administrateur

1. Inscris-toi sur ton site, remplis ton profil et envoie ton dossier.
2. Dans le SQL Editor de Supabase, ouvre `supabase/first_admin.sql`, remplace l'adresse e-mail par la tienne et exécute-le.
3. Recharge le site : l'onglet **Modération** apparaît. Pour nommer d'autres modérateurs : *Modération > Membres > dossier du membre > Rôle*.

### 4. Options (recommandées avant l'ouverture publique)

**Notifications push**

1. Sur ton ordinateur : `npx web-push generate-vapid-keys`.
2. Ajoute dans Vercel `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (ex. `mailto:contact@polyamour.fr`) et `PUSH_WEBHOOK_SECRET` (une longue chaîne aléatoire), puis redéploie.
3. Dans Supabase, *Integrations > Database Webhooks* (ou *Database > Webhooks*), crée deux webhooks « Insert » sur les tables `messages` et `matches`, de type HTTP POST vers `https://ton-site/api/push/notify`, avec l'en-tête `x-webhook-secret: <PUSH_WEBHOOK_SECRET>`.

**Détection automatique de nudité**

Crée un compte [Sightengine](https://sightengine.com) et ajoute `SIGHTENGINE_USER` et `SIGHTENGINE_SECRET` dans Vercel. Les photos explicites sont alors refusées automatiquement et le profil passe en relecture. Mentionne Sightengine comme sous-traitant dans la politique de confidentialité.

### 5. Avant d'ouvrir au public

- Complète les mentions entre crochets dans `src/app/mentions-legales`, `src/app/cgu` et `src/app/confidentialite`, et fais relire ces pages par un·e juriste.
- Réalise l'analyse d'impact (AIPD) et le registre des traitements : obligatoires ici (données sensibles + géolocalisation).
- Prévois l'e-mail d'avertissement envoyé un mois avant la suppression d'un compte inactif depuis 2 ans (la suppression, elle, est automatique).

## Développement

```bash
npm install
cp .env.example .env.local   # puis renseigne les valeurs d'un projet Supabase de test
npm run dev                  # http://localhost:3000
npm run lint                 # vérification TypeScript
npm run build
```

Tests de la base (règles d'accès, modération, RGPD : 66 vérifications) sur un PostgreSQL local, sans Supabase :

```bash
PGHOST=/tmp PGPORT=5432 PGUSER=postgres npm run test:db
```

### Organisation

```
supabase/migrations/   schéma, règles métier, fonctions RPC, modération, sécurité (RLS, stockage)
supabase/tests/        bouchon Supabase + scénarios de bout en bout en SQL
src/app/               pages (inscription, découverte, messages, communauté, profil, modération, pages légales)
src/app/api/           notifications push et détection de nudité (côté serveur)
src/components/        composants partagés
src/lib/               client Supabase, libellés français, photos, géocodage, push
public/sw.js           service worker (hors ligne + push)
```

La recherche de ville utilise l'API de géocodage gratuite d'Open-Meteo ; seul le centre de la ville est enregistré.
