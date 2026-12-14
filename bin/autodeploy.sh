#!/bin/bash
# Mise à jour automatique : appelé par cron toutes les 5 minutes.
# Si la branche main de GitHub a un nouveau commit, cPanel le récupère et le déploie (.cpanel.yml).
REPO="$HOME/repositories/polyamour"
LOG="$HOME/polyamou.re/storage/deploy.log"
cd "$REPO" || exit 1
/usr/bin/git fetch -q origin main || exit 1
LOCAL=$(/usr/bin/git rev-parse HEAD)
REMOTE=$(/usr/bin/git rev-parse origin/main)
[ "$LOCAL" = "$REMOTE" ] && exit 0
echo "$(date '+%F %T') mise à jour ${LOCAL:0:7} -> ${REMOTE:0:7}" >> "$LOG"
/usr/bin/uapi --output=json VersionControl update repository_root="$REPO" branch=main >/dev/null 2>>"$LOG"
/usr/bin/uapi --output=json VersionControlDeployment create repository_root="$REPO" >/dev/null 2>>"$LOG"
