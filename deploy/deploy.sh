#!/usr/bin/env bash
# First-time deploy: generates .env with random secrets (if missing),
# asks for the domain and the Cloudflare API token, checks the ports,
# builds the images and starts the stack.
#
# Run from anywhere: ./deploy/deploy.sh
# Anything can be passed instead of typed, e.g.:
#   DOMAIN=travel-planner.example.com CF_API_TOKEN=xxx HTTPS_PORT=9443 ./deploy/deploy.sh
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

env_get() {
  grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true
}

# Adds NAME to .env if it is missing or empty: takes the value from the
# environment, otherwise asks for it (hidden input when the 3rd arg is "secret").
ensure_var() {
  local name=$1 question=$2 secret=${3:-}
  [ -n "$(env_get "$name")" ] && return 0

  local value=${!name:-}
  if [ -z "$value" ]; then
    if [ ! -t 0 ]; then
      echo "$name is not set. Run: $name=... ./deploy/deploy.sh"
      exit 1
    fi
    while [ -z "$value" ]; do
      if [ "$secret" = "secret" ]; then
        read -rsp "$question: " value; echo
      else
        read -rp "$question: " value
      fi
    done
  fi

  sed -i "/^$name=/d" .env
  echo "$name=$value" >> .env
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

# Host ports (80/443 are taken by another project)
HTTP_PORT=${HTTP_PORT:-8080}
HTTPS_PORT=${HTTPS_PORT:-8443}

# HTTPS: Let's Encrypt certificate through the Cloudflare DNS challenge
TLS_MODE=letsencrypt
EOF
  umask 022
  echo "==> Generated .env with a random DB password and JWT secret"
fi

# Also fills in an older .env that was made before HTTPS was added.
[ -n "$(env_get HTTPS_PORT)" ] || echo "HTTPS_PORT=${HTTPS_PORT:-8443}" >> .env
[ -n "$(env_get TLS_MODE)" ]   || echo "TLS_MODE=letsencrypt" >> .env
if [ "$(env_get TLS_MODE)" = "letsencrypt" ]; then
  ensure_var DOMAIN "Domain (e.g. travel-planner.example.com)"
  ensure_var CF_API_TOKEN "Cloudflare API token (Zone.DNS:Edit)" secret
fi
chmod 600 .env

HTTP_PORT=$(env_get HTTP_PORT);   HTTP_PORT=${HTTP_PORT:-8080}
HTTPS_PORT=$(env_get HTTPS_PORT); HTTPS_PORT=${HTTPS_PORT:-8443}
DOMAIN=$(env_get DOMAIN);         DOMAIN=${DOMAIN:-localhost}

if [ -z "$($DC ps -q caddy 2>/dev/null)" ]; then
  for port in "$HTTP_PORT" "$HTTPS_PORT"; do
    if ss -tln | awk '{print $4}' | grep -qE ":${port}\$"; then
      echo "Port ${port} is already taken by something else."
      echo "Set other HTTP_PORT / HTTPS_PORT in .env and run again."
      exit 1
    fi
  done
fi

mkdir -p backups logs

echo "==> Building images"
$DC build

echo "==> Starting containers"
$DC up -d

$DC ps
echo
echo "Done. The site is on https://${DOMAIN}:${HTTPS_PORT}"
echo "The first certificate can take a minute: watch it with"
echo "  $DC logs -f caddy"
