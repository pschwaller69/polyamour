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
// Filet de sécurité : si une nouvelle version est envoyée (tmp/restart.txt change) et que
// l'hébergeur n'a pas redémarré l'application, ce processus s'arrête de lui-même.
// Passenger en relance alors un neuf, qui sert la nouvelle version.
const fs = require('fs');
const path = require('path');
const stampFile = path.join(__dirname, 'tmp', 'restart.txt');
const readStamp = () => {
  try {
    return fs.readFileSync(stampFile, 'utf8').trim();
  } catch {
    return '';
  }
};
const startStamp = readStamp();
setInterval(() => {
  const now = readStamp();
  if (now && now !== startStamp) {
    console.log(`Nouvelle version détectée (${now}) : arrêt pour redémarrage.`);
    setTimeout(() => process.exit(0), 2000);
  }
}, 5000).unref();
require('./app/server.js');
JS
echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $(cat .next/BUILD_ID)" > deploy/tmp/restart.txt
echo "Dossier deploy/ prêt : $(find deploy -type f | wc -l) fichiers, $(du -sh deploy | cut -f1)"
