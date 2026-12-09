#!/usr/bin/env bash
# Update: dumps the database into backups/, pulls the code,
# rebuilds the images and restarts the containers.
# Run from anywhere: ./deploy/update.sh
set -euo pipefail

cd "$(dirname "$0")/.."

KEEP_BACKUPS=14

if docker info >/dev/null 2>&1; then
  DC="docker compose"
else
  DC="sudo docker compose"
fi

mkdir -p backups

# 1. Database dump (only if the database is running)
if [ -n "$($DC ps -q --status running db 2>/dev/null)" ]; then
  FILE="backups/db_$(date +%Y-%m-%d_%H-%M-%S).sql.gz"
  echo "==> Dumping database to $FILE"
  $DC exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' | gzip > "$FILE"
  if [ "$(gunzip -c "$FILE" | head -c 1 | wc -c)" -eq 0 ]; then
    rm -f "$FILE"
    echo "The dump came out empty: update stopped, nothing was changed."
    exit 1
  fi
  echo "    $(du -h "$FILE" | cut -f1)"
else
  echo "==> Database is not running, skipping the backup"
fi

# Keep only the newest KEEP_BACKUPS dumps
ls -1t backups/db_*.sql.gz 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f

# 2. New code
echo "==> git pull"
git pull --ff-only

# 3. Build before stopping, so a failed build leaves the site running
echo "==> Building images"
$DC build

# 4. Restart
echo "==> Stopping containers"
$DC down
echo "==> Starting containers"
$DC up -d

# Remove the old images left over from the rebuild
docker image prune -f >/dev/null 2>&1 || sudo docker image prune -f >/dev/null

$DC ps
echo
echo "Update done."
