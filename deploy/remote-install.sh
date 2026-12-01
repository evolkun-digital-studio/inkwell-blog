#!/usr/bin/env bash

set -Eeuo pipefail
readonly APP_DIR="/home/play/apps/playsphereworld"
readonly INCOMING_DIR="$APP_DIR/incoming"
readonly RELEASES_DIR="$APP_DIR/releases"
readonly SHARED_DIR="$APP_DIR/shared"

sha="${1:?Usage: remote-install.sh RELEASE_SHA}"
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid release SHA" >&2; exit 1; }
archive="playsphereworld-${sha}-linux-x64.tar.gz"
checksum="${archive}.sha256"

install -d -m 0750 "$INCOMING_DIR" "$RELEASES_DIR" "$SHARED_DIR"
exec 9>"$SHARED_DIR/deploy.lock"
flock -n 9 || { echo "Another deployment or rollback is active" >&2; exit 1; }

cd "$INCOMING_DIR"
sha256sum --check "$checksum"

release="$RELEASES_DIR/$sha"
if [[ ! -d "$release" ]]; then
  temporary="$RELEASES_DIR/.${sha}.tmp.$$"
  install -d -m 0750 "$temporary"
  trap 'rm -rf -- "$temporary"' EXIT
  tar -xzf "$archive" -C "$temporary" --no-same-owner --no-same-permissions
  test "$(tr -d '\r\n' < "$temporary/RELEASE_SHA")" = "$sha"
  test -f "$temporary/server.js"
  if find "$temporary" -name '.env*' -print -quit | grep -q .; then
    echo "Artifact contains an environment file" >&2
    exit 1
  fi
  chmod -R u=rwX,go=rX "$temporary"
  mv "$temporary" "$release"
  trap - EXIT
fi

DEPLOY_LOCK_HELD=true bash "$release/ops/activate-release.sh" "$release"
rm -f -- "$INCOMING_DIR/$archive" "$INCOMING_DIR/$checksum" "$INCOMING_DIR/remote-install.sh"
