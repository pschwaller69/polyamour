#!/usr/bin/env bash
# Prépare le dossier « deploy/ » envoyé sur o2switch :
#   deploy/server.js        point d'entrée déclaré dans cPanel (« Application startup file »)
#   deploy/app/             serveur autonome Next.js (avec ses propres node_modules)
#   deploy/tmp/restart.txt  modifié à chaque envoi : Passenger redémarre alors l'application
# Le serveur est rangé dans app/ car le sélecteur Node.js de cPanel (CloudLinux) refuse
# un dossier node_modules à la racine de l'application.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf deploy
mkdir -p deploy/tmp
cp -r .next/standalone deploy/app
mkdir -p deploy/app/.next
cp -r .next/static deploy/app/.next/static
rm -rf deploy/app/public && cp -r public deploy/app/public
cat > deploy/server.js <<'JS'
// Point d'entrée pour o2switch (Passenger) : démarre le serveur Next.js rangé dans app/.
require('./app/server.js');
JS
date -u +%Y-%m-%dT%H:%M:%SZ > deploy/tmp/restart.txt
echo "Dossier deploy/ prêt : $(find deploy -type f | wc -l) fichiers, $(du -sh deploy | cut -f1)"
