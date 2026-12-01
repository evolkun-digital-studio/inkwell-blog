#!/usr/bin/env bash

set -Eeuo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/deploy-lib.sh"

ensure_layout
acquire_deploy_lock
original="$(readlink -f "$CURRENT_LINK" 2>/dev/null || true)"
target="${1:-$(readlink -f "$PREVIOUS_LINK" 2>/dev/null || true)}"
[[ -n "$target" ]] || { echo "No previous release is available" >&2; exit 1; }
target="$(validate_release "$target")"
[[ "$target" != "$original" ]] || { echo "Target is already active" >&2; exit 1; }
target_sha="$(release_sha "$target")"

trap stop_candidate EXIT
verify_candidate "$target"
atomic_symlink "$target" "$CURRENT_LINK"
write_release_env "$(release_sha "$target")"

if restart_service && verify_active "$target_sha"; then
  [[ -n "$original" ]] && atomic_symlink "$original" "$PREVIOUS_LINK"
  cleanup_releases
  echo "Rolled back to $(release_sha "$target")"
  exit 0
fi

echo "Rollback activation failed; restoring original release" >&2
if [[ -n "$original" ]]; then
  atomic_symlink "$original" "$CURRENT_LINK"
  original_sha="$(release_sha "$original")"
  write_release_env "$original_sha"
  restart_service
  verify_active "$original_sha" || true
fi
exit 1
