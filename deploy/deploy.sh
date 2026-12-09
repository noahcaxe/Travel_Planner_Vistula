#!/usr/bin/env bash
# First-time deploy: generates .env with random secrets (if missing),
# checks the environment, builds the images and starts the stack.
#
# Run from anywhere: ./deploy/deploy.sh
# Defaults can be overridden on the first run, e.g.:
#   HTTP_PORT=9090 ./deploy/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

command -v docker >/dev/null || { echo "Docker is not installed"; exit 1; }

if docker info >/dev/null 2>&1; then
  DOCKER="docker"
else
  DOCKER="sudo docker"
fi
DC="$DOCKER compose"

$DC version >/dev/null || { echo "docker compose plugin is not installed"; exit 1; }

# Random hex string: safe inside DATABASE_URL, no characters to escape.
gen_secret() {
  od -An -tx1 -N"$1" /dev/urandom | tr -d ' \n'
}

if [ ! -f .env ]; then
  # Postgres sets the password only when the volume is created. A new random
  # password on top of an old volume would lock the backend out of the DB.
  if $DOCKER volume inspect travel_pgdata >/dev/null 2>&1; then
    echo ".env is missing, but the database volume travel_pgdata already exists."
    echo "Restore the old .env, or remove the volume (DATA WILL BE LOST):"
    echo "  $DOCKER volume rm travel_pgdata"
    exit 1
  fi

  APP_NAME=${APP_NAME:-Travel Planner}
  POSTGRES_USER=${POSTGRES_USER:-travel}
  POSTGRES_DB=${POSTGRES_DB:-travel}
  POSTGRES_PASSWORD=$(gen_secret 24)
  JWT_SECRET=$(gen_secret 32)
  HTTP_PORT=${HTTP_PORT:-8080}

  umask 077
  cat > .env <<EOF
APP_NAME=${APP_NAME}

DATABASE_URL=postgresql+asyncpg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}

POSTGRES_USER=${POSTGRES_USER}
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
POSTGRES_DB=${POSTGRES_DB}
POSTGRES_HOST=db
POSTGRES_PORT=5432

JWT_SECRET=${JWT_SECRET}
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7

# Host port the site is published on
HTTP_PORT=${HTTP_PORT}
EOF
  umask 022
  echo "==> Generated .env with a random DB password and JWT secret"
fi

HTTP_PORT=$(grep -E '^HTTP_PORT=' .env | cut -d= -f2 || true)
HTTP_PORT=${HTTP_PORT:-8080}

if ss -tln | awk '{print $4}' | grep -qE ":${HTTP_PORT}\$" \
   && [ -z "$($DC ps -q caddy 2>/dev/null)" ]; then
  echo "Port ${HTTP_PORT} is already taken by something else."
  echo "Set another HTTP_PORT in .env and run again."
  exit 1
fi

mkdir -p backups logs

echo "==> Building images"
$DC build

echo "==> Starting containers"
$DC up -d

$DC ps
echo
echo "Done. The site is on http://<server-ip>:${HTTP_PORT}"
