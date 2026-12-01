#!/usr/bin/env bash

set -Eeuo pipefail
readonly ENV_FILE="/home/play/apps/playsphereworld/shared/production.env"
test -f "$ENV_FILE" || { echo "Missing production environment file" >&2; exit 1; }

secret="$('/opt/playsphereworld-runtime/node-v24.23.0-linux-x64/bin/node' --env-file="$ENV_FILE" -e 'process.stdout.write(process.env.SCHEDULE_PUBLISH_SECRET || "")')"
[[ "$secret" =~ ^[A-Za-z0-9_-]{32,}$ ]] || { echo "SCHEDULE_PUBLISH_SECRET is missing or invalid" >&2; exit 1; }

{
  printf 'url = "http://127.0.0.1:3020/api/internal/publish-due"\n'
  printf 'request = "POST"\n'
  printf 'header = "Authorization: Bearer %s"\n' "$secret"
  printf 'fail\nshow-error\nsilent\nmax-time = 30\n'
} | /usr/bin/curl --config -
