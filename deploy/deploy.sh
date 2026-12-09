#!/usr/bin/env bash
# First-time deploy: checks the environment, builds the images and starts the stack.
# Run from anywhere: ./deploy/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

if docker info >/dev/null 2>&1; then
  DC="docker compose"
else
  DC="sudo docker compose"
fi

command -v docker >/dev/null || { echo "Docker is not installed"; exit 1; }
$DC version >/dev/null || { echo "docker compose plugin is not installed"; exit 1; }

if [ ! -f .env ]; then
  cp env_example .env
  echo ".env was missing: created it from env_example."
  echo "Fill in the real values in .env and run this script again."
  exit 1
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
