#!/usr/bin/env bash

set -Eeuo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/deploy-lib.sh"

release="${1:?Usage: activate-release.sh RELEASE_DIRECTORY}"
ensure_layout
acquire_deploy_lock
release="$(validate_release "$release")"
sha="$(release_sha "$release")"
previous="$(readlink -f "$CURRENT_LINK" 2>/dev/null || true)"

trap stop_candidate EXIT
verify_candidate "$release"

if [[ -n "$previous" ]]; then atomic_symlink "$previous" "$PREVIOUS_LINK"; fi
atomic_symlink "$release" "$CURRENT_LINK"
write_release_env "$sha"

if restart_service && verify_active "$sha"; then
  install_operational_scripts "$release"
  cleanup_releases
  echo "Activated release $sha"
  exit 0
fi

echo "Production activation failed; starting automatic rollback" >&2
if [[ -n "$previous" ]]; then
  previous="$(validate_release "$previous")"
  atomic_symlink "$previous" "$CURRENT_LINK"
  previous_sha="$(release_sha "$previous")"
  write_release_env "$previous_sha"
  restart_service
  verify_active "$previous_sha" || { echo "Rollback health verification failed" >&2; exit 1; }
  echo "Rolled back to $previous_sha" >&2
else
  stop_service
  [[ -L "$CURRENT_LINK" ]] && rm -f "$CURRENT_LINK"
  echo "First deployment failed; service stopped and no release was activated" >&2
fi
exit 1
